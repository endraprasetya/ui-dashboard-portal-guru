import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { pemeliharaanAktif, RUTE_PEMELIHARAAN_INTERNAL } from '@/lib/pemeliharaan'

export function middleware(request: NextRequest) {
  if (!pemeliharaanAktif()) return NextResponse.next()

  const { pathname } = request.nextUrl

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { error: 'Sedang dalam pemeliharaan sistem.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  if (pathname === RUTE_PEMELIHARAAN_INTERNAL) return NextResponse.next()

  const url = request.nextUrl.clone()
  url.pathname = RUTE_PEMELIHARAAN_INTERNAL
  return NextResponse.rewrite(url)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
}