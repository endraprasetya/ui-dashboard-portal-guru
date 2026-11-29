import { adalahBendaharaYayasan } from '@/lib/bendahara'
import { adalahKepalaSekolah } from '@/lib/kepala-sekolah'
import { kanonNamaUnit, unitDariAkun } from '@/lib/siswa'
import { supabase } from '@/lib/supabase'

export const UNIT_PORTAL = ['Kartasura', 'Nogosari', 'Cepogo'] as const

export type AkunPortal = {
  username?: string
  role?: string
  unit?: string
  nama_lengkap?: string
  nama?: string
  sekolah?: string
}

export async function akunDariHeader(request: Request): Promise<AkunPortal | null> {
  const username = String(request.headers.get('x-portal-username') || '').trim()
  if (!username) return null
  const { data, error } = await supabase
    .from('users')
    .select('username,role,unit,nama_lengkap,sekolah')
    .eq('username', username)
    .limit(1)
  if (error || !data?.length) return null
  return data[0] as AkunPortal
}

function unitDikenal(nilai?: string | null) {
  const kunci = kanonNamaUnit(nilai)
  return (UNIT_PORTAL as readonly string[]).includes(kunci) ? kunci : ''
}

/** Kepala sekolah terkunci ke unitnya. Rekap semua unit hanya untuk Bendahara Yayasan. */
export async function unitKeuanganDiizinkan(request: Request, diminta?: string | null) {
  const akun = await akunDariHeader(request)
  const semua = /^semua\s*unit$/i.test(String(diminta || '').trim())
  const kepala = Boolean(akun && adalahKepalaSekolah(akun) && !adalahBendaharaYayasan(akun))
  if (kepala) {
    const milik = unitDariAkun(akun)
    return { unit: milik, semua: false, ditolak: !milik }
  }
  if (semua) {
    if (!akun || !adalahBendaharaYayasan(akun)) return { unit: '', semua: false, ditolak: true }
    return { unit: 'Semua Unit', semua: true, ditolak: false }
  }
  if (akun && adalahBendaharaYayasan(akun)) {
    const kunci = unitDikenal(diminta)
    return { unit: kunci, semua: false, ditolak: !kunci }
  }
  if (akun) {
    const milik = unitDariAkun(akun)
    if (milik) return { unit: milik, semua: false, ditolak: false }
  }
  const kunci = unitDikenal(diminta)
  return { unit: kunci, semua: false, ditolak: !kunci }
}

/** Unit SIDIA yang benar-benar boleh dimuat untuk permintaan ini. */
export async function unitSidiaDiizinkan(request: Request, diminta?: string | null) {
  const akun = await akunDariHeader(request)
  if (akun && adalahKepalaSekolah(akun) && !adalahBendaharaYayasan(akun)) {
    return unitDariAkun(akun) || ''
  }
  return kanonNamaUnit(diminta)
}
