export type DbFilter =
  | { kind: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'; column: string; value: unknown }
  | { kind: 'ilike' | 'like'; column: string; value: string }
  | { kind: 'in'; column: string; values: unknown[] }
  | { kind: 'not'; column: string; operator: string; value: unknown }
  | { kind: 'or'; raw: string }

export type DbOrder = { column: string; ascending: boolean }

export type DbRequest = {
  table: string
  action: 'select' | 'insert' | 'update' | 'delete' | 'upsert'
  columns?: string
  selectOptions?: { count?: 'exact'; head?: boolean }
  rows?: Record<string, unknown> | Record<string, unknown>[]
  filters?: DbFilter[]
  order?: DbOrder[]
  limit?: number
  offset?: number
  range?: { from: number; to: number }
  upsertOnConflict?: string
  returning?: string
  single?: boolean
  maybeSingle?: boolean
}

export type DbError = { message: string; code: string; details?: string; hint?: string }

export type DbResult<T = unknown> = {
  data: T | null
  error: DbError | null
  count?: number | null
}