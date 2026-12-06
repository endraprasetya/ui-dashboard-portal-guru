import { createMysqlSupabaseClient, type MysqlSupabaseClient } from '@/lib/db/mysql-client'

const globalForSupabase = globalThis as unknown as {
  __portalGuruMysqlClient?: MysqlSupabaseClient
}

export const supabase = globalForSupabase.__portalGuruMysqlClient ?? createMysqlSupabaseClient()

if (!globalForSupabase.__portalGuruMysqlClient) {
  globalForSupabase.__portalGuruMysqlClient = supabase
}