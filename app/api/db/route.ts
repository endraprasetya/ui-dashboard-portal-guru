import { NextResponse } from 'next/server'

import { executeDbRequest } from '@/lib/db/execute-request'
import type { DbRequest } from '@/lib/db/types'
import { pemeliharaanAktif } from '@/lib/pemeliharaan'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  if (pemeliharaanAktif()) {
    return NextResponse.json(
      { data: null, error: { message: 'Aplikasi sedang dalam pemeliharaan.', code: 'MAINTENANCE' } },
      { status: 503 },
    )
  }

  let body: DbRequest
  try {
    body = (await request.json()) as DbRequest
  } catch {
    return NextResponse.json(
      { data: null, error: { message: 'Body JSON tidak valid', code: 'PGRST102' } },
      { status: 400 },
    )
  }

  const result = await executeDbRequest(body)
  const status = result.error?.code === 'PGRST205' ? 404 : result.error ? 400 : 200
  return NextResponse.json(result, { status })
}