import { NextResponse } from 'next/server'
import { unitKeuanganDiizinkan } from '@/lib/akses-unit'
import { denganAmpssKepsekAktif, muatRekapKeuangan, muatRekapKeuanganSemuaUnit } from '@/lib/ampss'
import { terapkanFilterTanggalRekap } from '@/lib/keuangan-filter-tanggal'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const segar = params.get('segar') === '1'
  const diminta = params.has('unit') ? params.get('unit') || '' : undefined
  const tanggal = String(params.get('tanggal') || '').trim().slice(0, 10)
  try {
    const izin = await unitKeuanganDiizinkan(request, diminta)
    if (izin.ditolak) {
      return NextResponse.json(
        { pesan: 'Unit ini tidak dapat dibuka dari akun yang sedang masuk.' },
        { status: 403, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : undefined
    let data = await denganAmpssKepsekAktif(() =>
      izin.semua ? muatRekapKeuanganSemuaUnit(segar, iso) : muatRekapKeuangan(segar, izin.unit, iso),
    )
    const unitLabel = izin.semua ? 'Semua Unit' : izin.unit
    if (/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
      data = await terapkanFilterTanggalRekap(data, unitLabel, tanggal)
    }
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Data keuangan AMPSS belum dapat dimuat.'
    const status = pesan.includes('belum diisi') ? 503 : 502
    return NextResponse.json({ pesan }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}
