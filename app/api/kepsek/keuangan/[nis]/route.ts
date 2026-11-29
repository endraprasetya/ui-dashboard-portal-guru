import { NextResponse } from 'next/server'
import { unitKeuanganDiizinkan } from '@/lib/akses-unit'
import { denganAmpssKepsekAktif, muatDetailTunggakan } from '@/lib/ampss'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type Konteks = { params: Promise<{ nis: string }> }

export async function GET(request: Request, konteks: Konteks) {
  const { nis } = await konteks.params
  const params = new URL(request.url).searchParams
  const diminta = params.has('unit') ? params.get('unit') || '' : undefined
  const tanggal = String(params.get('tanggal') || '').trim().slice(0, 10)
  try {
    const izin = await unitKeuanganDiizinkan(request, diminta)
    if (izin.ditolak || izin.semua || !izin.unit) {
      return NextResponse.json(
        { pesan: 'Rincian tagihan unit lain tidak dapat dibuka dari akun ini.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const filterTanggal = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : undefined
    const data = await denganAmpssKepsekAktif(() => muatDetailTunggakan(decodeURIComponent(nis), izin.unit, filterTanggal))
    if (!data) return NextResponse.json({ pesan: 'Siswa tidak ditemukan pada rekap tunggakan.' }, { status: 404 })
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Rincian tagihan belum dapat dimuat.'
    const status = pesan.includes('belum diisi') ? 503 : 502
    return NextResponse.json({ pesan }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}
