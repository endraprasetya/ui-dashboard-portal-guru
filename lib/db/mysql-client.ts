import { createClient } from '@supabase/supabase-js'

import { createQueryBuilder } from './query-builder'
import type { DbRequest, DbResult } from './types'

function resolveSupabaseUrl(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  try {
    const url = new URL(value)
    const project = url.pathname.match(/\/project\/([a-z0-9]+)(?:\/|$)/i)
    if (url.hostname === 'supabase.com' && project) {
      return `https://${project[1]}.supabase.co`
    }
    if (url.hostname.endsWith('.supabase.co')) {
      return `${url.protocol}//${url.hostname}`
    }
  } catch {
    return value.replace(/\/+$/, '')
  }
  return value.replace(/\/+$/, '')
}

const supabaseUrl = resolveSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL || '')
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
const storageEnabled = Boolean(supabaseUrl && supabaseAnonKey)

const storageStub = {
  from: (_bucket: string) => ({
    upload: async () => ({
      data: null,
      error: { message: 'Storage Supabase belum dikonfigurasi (NEXT_PUBLIC_SUPABASE_URL/KEY).', name: 'StorageError' },
    }),
    getPublicUrl: (path: string) => ({ data: { publicUrl: path } }),
    remove: async () => ({ data: null, error: null }),
    list: async () => ({ data: [], error: null }),
  }),
}

const supabaseStorageClient = storageEnabled
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }).storage
  : storageStub

type ChannelStub = {
  on: () => ChannelStub
  subscribe: (callback?: (status: string) => void) => ChannelStub
  unsubscribe: () => void
  send: () => Promise<{ error: null }>
}

function createChannelStub(): ChannelStub {
  const stub: ChannelStub = {
    on: () => stub,
    subscribe: (callback) => {
      queueMicrotask(() => callback?.('SUBSCRIBED'))
      return stub
    },
    unsubscribe: () => {},
    send: async () => ({ error: null }),
  }
  return stub
}

function apiDbUrl(): string {
  if (typeof window !== 'undefined') return '/api/db'
  const base = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL
  if (base) {
    const origin = base.startsWith('http') ? base : `https://${base}`
    return `${origin.replace(/\/+$/, '')}/api/db`
  }
  const port = process.env.PORT || '3000'
  return `http://127.0.0.1:${port}/api/db`
}

async function executeDbHttp(req: DbRequest): Promise<DbResult> {
  const res = await fetch(apiDbUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  })
  const body = (await res.json()) as DbResult
  if (!res.ok && body.error) {
    return body
  }
  if (!res.ok) {
    return {
      data: null,
      error: {
        message: `Permintaan database gagal (${res.status})`,
        code: 'DB_HTTP_ERROR',
      },
    }
  }
  return body
}

const executor = executeDbHttp

export function createMysqlSupabaseClient() {
  return {
    from: <T = unknown>(table: string) => createQueryBuilder<T>(table, executor),
    channel: (_name: string) => createChannelStub(),
    removeChannel: async (_channel: ChannelStub) => {},
    storage: supabaseStorageClient,
  }
}

export type MysqlSupabaseClient = ReturnType<typeof createMysqlSupabaseClient>