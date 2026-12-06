import type { DbRequest, DbResult } from './types'

export type PostgrestError = { message: string; code?: string; details?: string; hint?: string }

export type SelectOptions = { count?: 'exact'; head?: boolean }

type Executor = (req: DbRequest) => Promise<DbResult>

function cloneRequest(req: DbRequest): DbRequest {
  return {
    ...req,
    filters: req.filters ? [...req.filters] : [],
    order: req.order ? [...req.order] : undefined,
    rows: req.rows
      ? Array.isArray(req.rows)
        ? req.rows.map((r) => ({ ...r }))
        : { ...req.rows }
      : undefined,
  }
}

export class MysqlQueryBuilder<T = unknown> implements PromiseLike<{
  data: T | null
  error: PostgrestError | null
  count?: number | null
}> {
  private req: DbRequest

  constructor(table: string, executor: Executor, initial?: Partial<DbRequest>) {
    this.req = {
      table,
      action: 'select',
      filters: [],
      ...initial,
    }
    this.executor = executor
  }

  private executor: Executor

  private async run(): Promise<{ data: T | null; error: PostgrestError | null; count?: number | null }> {
    const result = await this.executor(cloneRequest(this.req))
    return {
      data: result.data as T | null,
      error: result.error,
      count: result.count ?? null,
    }
  }

  then<TResult1 = { data: T | null; error: PostgrestError | null; count?: number | null }, TResult2 = never>(
    onfulfilled?:
      | ((value: { data: T | null; error: PostgrestError | null; count?: number | null }) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected)
  }

  select(columns = '*', options?: SelectOptions): this {
    if (this.req.action !== 'select' && !this.req.returning) {
      this.req.returning = columns
      if (options) this.req.selectOptions = options
      return this
    }
    this.req.action = 'select'
    this.req.columns = columns
    if (options) this.req.selectOptions = options
    return this
  }

  insert(rows: Record<string, unknown> | Record<string, unknown>[]): this {
    this.req.action = 'insert'
    this.req.rows = rows
    return this
  }

  update(row: Record<string, unknown>): this {
    this.req.action = 'update'
    this.req.rows = row
    return this
  }

  delete(): this {
    this.req.action = 'delete'
    return this
  }

  upsert(rows: Record<string, unknown> | Record<string, unknown>[], options?: { onConflict?: string }): this {
    this.req.action = 'upsert'
    this.req.rows = rows
    if (options?.onConflict) this.req.upsertOnConflict = options.onConflict
    return this
  }

  eq(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'eq', column, value })
    return this
  }

  neq(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'neq', column, value })
    return this
  }

  gt(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'gt', column, value })
    return this
  }

  gte(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'gte', column, value })
    return this
  }

  lt(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'lt', column, value })
    return this
  }

  lte(column: string, value: unknown): this {
    this.req.filters!.push({ kind: 'lte', column, value })
    return this
  }

  ilike(column: string, pattern: string): this {
    this.req.filters!.push({ kind: 'ilike', column, value: pattern })
    return this
  }

  in(column: string, values: unknown[]): this {
    this.req.filters!.push({ kind: 'in', column, values })
    return this
  }

  not(column: string, operator: string, value: unknown): this {
    this.req.filters!.push({ kind: 'not', column, operator, value })
    return this
  }

  or(expression: string): this {
    this.req.filters!.push({ kind: 'or', raw: expression })
    return this
  }

  order(column: string, options?: { ascending?: boolean }): this {
    if (!this.req.order) this.req.order = []
    this.req.order.push({ column, ascending: options?.ascending !== false })
    return this
  }

  limit(n: number): this {
    this.req.limit = n
    return this
  }

  range(from: number, to: number): this {
    this.req.range = { from, to }
    return this
  }

  single(): this {
    this.req.single = true
    this.req.maybeSingle = false
    if (!this.req.limit) this.req.limit = 2
    return this
  }

  maybeSingle(): this {
    this.req.maybeSingle = true
    this.req.single = false
    if (!this.req.limit) this.req.limit = 2
    return this
  }
}

export function createQueryBuilder<T = unknown>(table: string, executor: Executor) {
  return new MysqlQueryBuilder<T>(table, executor)
}