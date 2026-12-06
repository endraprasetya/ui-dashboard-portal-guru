import 'server-only'

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise'

import { assertAllowedTable, assertColumnName, dbError, parseSelectColumns } from './allowlist'
import { getPool } from './pool'
import type { DbFilter, DbOrder, DbRequest, DbResult, DbError } from './types'

export type { DbFilter, DbOrder, DbRequest, DbResult, DbError } from './types'

const PGRST116: DbError = {
  message: 'JSON object requested, multiple (or no) rows returned',
  code: 'PGRST116',
}

function toDbError(err: unknown): DbError {
  if (err && typeof err === 'object' && 'code' in err && 'message' in err) {
    const e = err as { message?: string; code?: string }
    return {
      message: e.message || 'Database error',
      code: e.code || 'DB_ERROR',
    }
  }
  if (err instanceof Error) {
    const mysqlCode = (err as Error & { errno?: number }).errno
    if (mysqlCode === 1062) {
      return { message: err.message, code: '23505' }
    }
    if (mysqlCode === 1452) {
      return { message: err.message, code: '23503' }
    }
    if (mysqlCode === 1146) {
      return { message: err.message, code: 'PGRST205' }
    }
    return { message: err.message, code: 'DB_ERROR' }
  }
  return { message: String(err), code: 'DB_ERROR' }
}

function sqlColumnList(columns: string[] | '*', tableAlias?: string): string {
  if (columns === '*') return '*'
  const prefix = tableAlias ? `${tableAlias}.` : ''
  return columns.map((c) => `${prefix}\`${c}\``).join(', ')
}

function serializeValue(value: unknown): unknown {
  if (value === undefined) return null
  if (value !== null && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    return JSON.stringify(value)
  }
  return value
}

type WhereBuild = { sql: string; params: unknown[] }

function buildCompare(column: string, op: string, value: unknown, params: unknown[]): string {
  const col = assertColumnName(column)
  if (op === 'is') {
    if (value === null) return `\`${col}\` IS NULL`
    if (value === 'null') return `\`${col}\` IS NULL`
    if (value === 'not.null' || value === 'not_null') return `\`${col}\` IS NOT NULL`
    return `\`${col}\` IS NULL`
  }
  if (op === 'ilike' || op === 'like') {
    const pattern = String(value)
    params.push(pattern)
    return `LOWER(\`${col}\`) LIKE LOWER(?)`
  }
  if (op === 'eq') {
    if (value === null) return `\`${col}\` IS NULL`
    params.push(serializeValue(value))
    return `\`${col}\` = ?`
  }
  if (op === 'neq') {
    if (value === null) return `\`${col}\` IS NOT NULL`
    params.push(serializeValue(value))
    return `\`${col}\` <> ?`
  }
  const sqlOp = op === 'gt' ? '>' : op === 'gte' ? '>=' : op === 'lt' ? '<' : op === 'lte' ? '<=' : '='
  params.push(serializeValue(value))
  return `\`${col}\` ${sqlOp} ?`
}

function parseOrPart(part: string): { column: string; op: string; value: unknown } | null {
  let raw = part.trim()
  if (!raw) return null
  const quoted = raw.match(/^(\w+)\.(eq|neq|gt|gte|lt|lte|ilike|like|is)\."(.+)"$/)
  if (quoted) {
    return { column: quoted[1], op: quoted[2], value: quoted[3] }
  }
  const unquoted = raw.match(/^(\w+)\.(eq|neq|gt|gte|lt|lte|ilike|like|is)\.(.+)$/)
  if (unquoted) {
    let value: unknown = unquoted[3]
    if (unquoted[2] === 'is') {
      value = unquoted[3] === 'null' ? null : unquoted[3]
    }
    return { column: unquoted[1], op: unquoted[2], value }
  }
  return null
}

function buildWhere(filters: DbFilter[] | undefined): WhereBuild {
  if (!filters?.length) return { sql: '', params: [] }
  const params: unknown[] = []
  const clauses: string[] = []

  for (const filter of filters) {
    if (filter.kind === 'or') {
      const parts = filter.raw.split(',')
      const orClauses: string[] = []
      for (const part of parts) {
        const parsed = parseOrPart(part)
        if (!parsed) continue
        const inner: unknown[] = []
        orClauses.push(buildCompare(parsed.column, parsed.op, parsed.value, inner))
        params.push(...inner)
      }
      if (orClauses.length) clauses.push(`(${orClauses.join(' OR ')})`)
      continue
    }
    if (filter.kind === 'not') {
      const col = assertColumnName(filter.column)
      const inner: unknown[] = []
      const innerSql = buildCompare(col, filter.operator, filter.value, inner)
      clauses.push(`NOT (${innerSql})`)
      params.push(...inner)
      continue
    }
    if (filter.kind === 'in') {
      const col = assertColumnName(filter.column)
      if (!filter.values.length) {
        clauses.push('1 = 0')
        continue
      }
      const placeholders = filter.values.map(() => '?').join(', ')
      clauses.push(`\`${col}\` IN (${placeholders})`)
      params.push(...filter.values.map(serializeValue))
      continue
    }
    if (filter.kind === 'ilike' || filter.kind === 'like') {
      clauses.push(buildCompare(filter.column, filter.kind, filter.value, params))
      continue
    }
    clauses.push(buildCompare(filter.column, filter.kind, filter.value, params))
  }

  return { sql: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '', params }
}

function buildOrder(order: DbOrder[] | undefined): string {
  if (!order?.length) return ''
  const parts = order.map((o) => `\`${assertColumnName(o.column)}\` ${o.ascending ? 'ASC' : 'DESC'}`)
  return ` ORDER BY ${parts.join(', ')}`
}

function buildLimit(req: DbRequest): { sql: string; params: unknown[] } {
  let limit: number | undefined
  let offset = req.offset ?? 0
  if (req.range) {
    offset = req.range.from
    limit = req.range.to - req.range.from + 1
  } else if (req.limit != null) {
    limit = req.limit
  }
  if (limit == null) return { sql: '', params: [] }
  return { sql: ' LIMIT ? OFFSET ?', params: [limit, offset] }
}

function shapeRows(
  rows: RowDataPacket[],
  opts: { single?: boolean; maybeSingle?: boolean },
): DbResult<RowDataPacket | RowDataPacket[] | null> {
  if (opts.single) {
    if (rows.length !== 1) return { data: null, error: PGRST116 }
    return { data: rows[0], error: null }
  }
  if (opts.maybeSingle) {
    if (rows.length > 1) return { data: null, error: PGRST116 }
    return { data: rows[0] ?? null, error: null }
  }
  return { data: rows, error: null }
}

async function runSelect(req: DbRequest): Promise<DbResult> {
  const table = assertAllowedTable(req.table)
  const columns = parseSelectColumns(req.columns)
  const where = buildWhere(req.filters)
  const order = buildOrder(req.order)
  const lim = buildLimit(req)

  if (req.selectOptions?.head && req.selectOptions?.count === 'exact') {
    const countSql = `SELECT COUNT(*) AS cnt FROM \`${table}\`${where.sql}`
    const pool = getPool()
    const [rows] = await pool.query<RowDataPacket[]>(countSql, where.params)
    const count = Number(rows[0]?.cnt ?? 0)
    return { data: null, error: null, count }
  }

  const selectSql =
    `SELECT ${sqlColumnList(columns)} FROM \`${table}\`${where.sql}${order}${lim.sql}`
  const params = [...where.params, ...lim.params]
  const pool = getPool()
  const [rows] = await pool.query<RowDataPacket[]>(selectSql, params)
  return shapeRows(rows, { single: req.single, maybeSingle: req.maybeSingle })
}

function rowList(req: DbRequest): Record<string, unknown>[] {
  if (!req.rows) return []
  return Array.isArray(req.rows) ? req.rows : [req.rows]
}

function insertColumns(rows: Record<string, unknown>[]): string[] {
  const keys = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) keys.add(assertColumnName(key))
  }
  return [...keys]
}

async function fetchReturning(
  table: string,
  returning: string | undefined,
  rows: Record<string, unknown>[],
  filters: DbFilter[] | undefined,
): Promise<RowDataPacket[]> {
  const cols = parseSelectColumns(returning || '*')
  const where = buildWhere(filters)
  if (where.sql) {
    const sql = `SELECT ${sqlColumnList(cols)} FROM \`${table}\`${where.sql}`
    const pool = getPool()
    const [data] = await pool.query<RowDataPacket[]>(sql, where.params)
    return data
  }
  if (rows.length === 1) {
    const row = rows[0]
    const keys = Object.keys(row).filter((k) => row[k] !== undefined)
    if (keys.length) {
      const clauses: string[] = []
      const params: unknown[] = []
      for (const key of keys) {
        clauses.push(buildCompare(key, 'eq', row[key], params))
      }
      const sql = `SELECT ${sqlColumnList(cols)} FROM \`${table}\` WHERE ${clauses.join(' AND ')} LIMIT 100`
      const pool = getPool()
      const [data] = await pool.query<RowDataPacket[]>(sql, params)
      return data
    }
  }
  return []
}

async function runInsert(req: DbRequest): Promise<DbResult> {
  const table = assertAllowedTable(req.table)
  const rows = rowList(req)
  if (!rows.length) return { data: [], error: null }

  const cols = insertColumns(rows)
  const placeholders = rows.map(() => `(${cols.map(() => '?').join(', ')})`).join(', ')
  const values = rows.flatMap((row) => cols.map((c) => serializeValue(row[c])))

  const sql = `INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES ${placeholders}`
  const pool = getPool()
  await pool.query<ResultSetHeader>(sql, values)

  if (req.returning) {
    const data = await fetchReturning(table, req.returning, rows, req.filters)
    return shapeRows(data, { single: req.single, maybeSingle: req.maybeSingle })
  }
  return { data: null, error: null }
}

async function runUpsert(req: DbRequest): Promise<DbResult> {
  const table = assertAllowedTable(req.table)
  const rows = rowList(req)
  if (!rows.length) return { data: [], error: null }

  const cols = insertColumns(rows)
  const conflictCols = (req.upsertOnConflict || '')
    .split(',')
    .map((c) => assertColumnName(c.trim()))
    .filter(Boolean)
  const updateCols = cols.filter((c) => !conflictCols.includes(c))
  const updateSql =
    updateCols.length > 0
      ? ` ON DUPLICATE KEY UPDATE ${updateCols.map((c) => `\`${c}\`=VALUES(\`${c}\`)`).join(', ')}`
      : ` ON DUPLICATE KEY UPDATE \`${cols[0]}\`=\`${cols[0]}\``

  const placeholders = rows.map(() => `(${cols.map(() => '?').join(', ')})`).join(', ')
  const values = rows.flatMap((row) => cols.map((c) => serializeValue(row[c])))
  const sql = `INSERT INTO \`${table}\` (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES ${placeholders}${updateSql}`

  const pool = getPool()
  await pool.query<ResultSetHeader>(sql, values)

  if (req.returning) {
    const data = await fetchReturning(table, req.returning, rows, req.filters)
    return shapeRows(data, { single: req.single, maybeSingle: req.maybeSingle })
  }
  return { data: null, error: null }
}

async function runUpdate(req: DbRequest): Promise<DbResult> {
  const table = assertAllowedTable(req.table)
  const row = rowList(req)[0]
  if (!row) {
    return { data: null, error: { message: 'Baris update kosong', code: 'PGRST102' } }
  }

  const cols = Object.keys(row).map(assertColumnName)
  const setSql = cols.map((c) => `\`${c}\` = ?`).join(', ')
  const setParams = cols.map((c) => serializeValue(row[c]))
  const where = buildWhere(req.filters)

  const sql = `UPDATE \`${table}\` SET ${setSql}${where.sql}`
  const pool = getPool()
  await pool.query<ResultSetHeader>(sql, [...setParams, ...where.params])

  if (req.returning) {
    const data = await fetchReturning(table, req.returning, [row], req.filters)
    return shapeRows(data, { single: req.single, maybeSingle: req.maybeSingle })
  }
  return { data: null, error: null }
}

async function runDelete(req: DbRequest): Promise<DbResult> {
  const table = assertAllowedTable(req.table)
  const where = buildWhere(req.filters)
  const sql = `DELETE FROM \`${table}\`${where.sql}`
  const pool = getPool()
  await pool.query<ResultSetHeader>(sql, where.params)
  return { data: null, error: null }
}

export async function executeDbRequest(req: DbRequest): Promise<DbResult> {
  try {
    switch (req.action) {
      case 'select':
        return await runSelect(req)
      case 'insert':
        return await runInsert(req)
      case 'upsert':
        return await runUpsert(req)
      case 'update':
        return await runUpdate(req)
      case 'delete':
        return await runDelete(req)
      default:
        return { data: null, error: { message: 'Aksi tidak dikenal', code: 'PGRST102' } }
    }
  } catch (err) {
    const thrown = err as Error & { code?: string }
    if (thrown.code && thrown.message) {
      return { data: null, error: { message: thrown.message, code: thrown.code } }
    }
    return { data: null, error: toDbError(err) }
  }
}