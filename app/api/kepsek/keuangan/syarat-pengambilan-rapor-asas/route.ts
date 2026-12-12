import { NextResponse } from 'next/server'
import { unitKeuanganDiizinkan } from '@/lib/akses-unit'
import { denganAmpssKepsekAktif, muatRekapPengambilanRaporAsas } from '@/lib/ampss'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const segar = params.get('segar') === '1'
  const diminta = params.has('unit') ? params.get('unit') || '' : undefined
  try {
    const izin = await unitKeuanganDiizinkan(request, diminta)
    if (izin.ditolak || izin.semua || !izin.unit) {
      return NextResponse.json(
        { pesan: 'Rekap pengambilan rapor unit lain tidak dapat dibuka dari akun ini.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const data = await denganAmpssKepsekAktif(() => muatRekapPengambilanRaporAsas(segar, izin.unit))
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Rekap pengambilan rapor belum dapat dimuat.'
    const status = pesan.includes('belum diisi') ? 503 : 502
    return NextResponse.json({ pesan }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}