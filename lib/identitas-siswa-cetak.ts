import { supabase } from '@/lib/supabase'
import { excludeAlumniSiswa, kanonNamaUnit, unitSama } from '@/lib/siswa'
import {
  kelasPakaiUrutanAbsenResmi,
  nomorAbsenResmiUntukNama,
  saringMuridAktif,
  type BarisSiswaMin,
  urutkanSiswaAbsenResmi,
} from '@/lib/siswa-kelas-aktif'

export type DataDiriSiswaRingkas = {
  nomor_induk_sekolah?: string | null
  nisn?: string | number | null
  nama_lengkap?: string | null
  kelas?: string | null
}

export type IdentitasSiswaCetak = {
  nis: string
  nisn: string
}

function teks(value: unknown) {
  const hasil = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!hasil || hasil === '-' || hasil.toLowerCase() === 'null') return ''
  return hasil
}

function normalNama(nama: string) {
  return nama
    .toLowerCase()
    .replace(/[''`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function normKelas(kelas: string) {
  return teks(kelas).toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function jarakEdit(a: string, b: string) {
  const s = a.length
  const t = b.length
  if (!s) return t
  if (!t) return s
  const dp = new Array(t + 1)
  for (let j = 0; j <= t; j++) dp[j] = j
  for (let i = 1; i <= s; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= t; j++) {
      const tmp = dp[j]
      dp[j] =
        a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1])
      prev = tmp
    }
  }
  return dp[t]
}

/** Cocokkan nama siswa ↔ `data_diri_siswa` (spasi, huruf besar, typo ringan). */
export function namaCocokDataDiri(namaSiswa: string, namaDiri: string) {
  const a = normalNama(namaSiswa)
  const b = normalNama(namaDiri)
  if (!a || !b) return false
  if (a === b) return true
  if (a.includes(b) || b.includes(a)) return true
  const wa = a.split(' ').filter(Boolean)
  const wb = b.split(' ').filter(Boolean)
  if (wa[0] && wb[0] && wa[0] === wb[0]) {
    if (wa.length === 1 || wb.length === 1) return true
    const belakangSama = wa[wa.length - 1] === wb[wb.length - 1]
    if (belakangSama) return true
    if (wa[1] && wb[1] && jarakEdit(wa[1], wb[1]) <= 2) return true
  }
  return false
}

function nisnDariBaris(row?: DataDiriSiswaRingkas | null) {
  if (!row || row.nisn == null || row.nisn === '') return ''
  return normalkanNisn10(String(row.nisn))
}

function skorBarisDiri(row: DataDiriSiswaRingkas, nama?: string, kelas?: string) {
  let skor = 0
  if (nisnDariBaris(row)) skor += 20
  if (nama && namaCocokDataDiri(nama, teks(row.nama_lengkap))) {
    skor += 10
    if (normalNama(nama) === normalNama(teks(row.nama_lengkap))) skor += 8
  }
  if (kelas && normKelas(kelas) === normKelas(teks(row.kelas))) skor += 6
  return skor
}

function pilihBarisDiriTerbaik(
  daftar: DataDiriSiswaRingkas[],
  nama?: string,
  kelas?: string,
): DataDiriSiswaRingkas | null {
  if (!daftar.length) return null
  const kn = kelas ? normKelas(kelas) : ''
  const saring = daftar.filter((row) => {
    if (kn && normKelas(teks(row.kelas)) !== kn) return false
    if (nama) return namaCocokDataDiri(nama, teks(row.nama_lengkap))
    return true
  })
  const kandidat = saring.length ? saring : daftar
  return [...kandidat].sort((a, b) => {
    const d = skorBarisDiri(b, nama, kelas) - skorBarisDiri(a, nama, kelas)
    if (d !== 0) return d
    const na = Number(hanyaDigit(teks(a.nomor_induk_sekolah))) || 0
    const nb = Number(hanyaDigit(teks(b.nomor_induk_sekolah))) || 0
    return na - nb
  })[0]
}

const KOLOM_DIRI = 'nama_lengkap,kelas,nomor_induk_sekolah,nisn'

const NIS_PREFIX_DEFAULT = '2441'

function hanyaDigit(value: string) {
  return value.replace(/\D/g, '')
}

/** NISN 10 digit (padding nol di depan bila kurang); kosong jika tidak ada digit. */
export function normalkanNisn10(nisn?: string) {
  const bersih = teks(String(nisn ?? '').replace(/\u00a0/g, ' '))
  const digit = hanyaDigit(bersih)
  if (!digit) return ''
  if (digit.length > 10) return digit.slice(-10)
  return digit.padStart(10, '0')
}

/** Prefix NIS sekolah (mis. 2441) atau nomor induk per siswa (mis. 2027). */
export function normalkanNis(nis?: string) {
  const mentah = teks(nis)
  if (!mentah) return NIS_PREFIX_DEFAULT
  if (mentah.includes('/')) {
    const awal = teks(mentah.split('/')[0])
    const digitAwal = hanyaDigit(awal)
    if (digitAwal.length >= 4 && digitAwal.length <= 8) return digitAwal
    return awal || NIS_PREFIX_DEFAULT
  }
  const digit = hanyaDigit(mentah)
  if (digit.length >= 1 && digit.length <= 8) return digit
  if (digit.length > 8) return digit.slice(0, 8)
  return mentah
}

/**
 * Teks baris cetak NIS/NISN: `2441/0123456789` (slash tunggal, NISN 10 digit).
 * Argumen `pemisah` diabaikan (kompatibilitas pemanggil lama).
 */
export function formatTeksNisNisn(nis?: string, nisn?: string, _pemisah?: string) {
  const nisMentah = teks(nis)
  const nisnMentah = teks(nisn)

  let prefix = normalkanNis(nisMentah)
  let n10 = normalkanNisn10(nisnMentah)

  if (nisMentah.includes('/') && !n10) {
    const [, ...sisanya] = nisMentah.split('/')
    n10 = normalkanNisn10(sisanya.join('/'))
  }
  if (!n10 && nisnMentah) n10 = normalkanNisn10(nisnMentah)
  if (!prefix || prefix === NIS_PREFIX_DEFAULT) {
    prefix = normalkanNis(nisMentah) || NIS_PREFIX_DEFAULT
  }

  if (prefix && n10) return `${prefix}/${n10}`
  if (n10) return `${NIS_PREFIX_DEFAULT}/${n10}`
  if (prefix && prefix !== NIS_PREFIX_DEFAULT) return prefix
  if (hanyaDigit(prefix) === NIS_PREFIX_DEFAULT) return `${NIS_PREFIX_DEFAULT}`
  return '-'
}

function kandidatNomorInduk(...nilai: (string | undefined)[]) {
  const out: string[] = []
  for (const mentah of nilai) {
    const t = teks(mentah)
    if (!t) continue
    const digit = hanyaDigit(t)
    if (digit && /^2441$/.test(digit) && digit.length <= 4) continue
    for (const kandidat of [t, digit].filter(Boolean)) {
      if (kandidat && !out.includes(kandidat)) out.push(kandidat)
    }
  }
  return out
}

type KonteksCocokDiri = { nama?: string; kelas?: string }

async function ambilBarisDataDiri(
  nilai: string,
  kolom: 'nomor_induk_sekolah' | 'nisn' = 'nomor_induk_sekolah',
  konteks?: KonteksCocokDiri,
) {
  const kunci = teks(nilai)
  if (!kunci) return null

  if (kolom === 'nisn') {
    const digit = hanyaDigit(kunci)
    const angka = digit ? Number(digit) : NaN
    const kunciNisn: (string | number)[] = [kunci]
    if (digit) kunciNisn.push(digit, normalkanNisn10(digit))
    if (Number.isFinite(angka)) kunciNisn.push(angka)
    for (const k of [...new Set(kunciNisn)]) {
      const { data } = await supabase.from('data_diri_siswa').select(KOLOM_DIRI).eq('nisn', k).limit(5)
      const baris = pilihBarisDiriTerbaik((data || []) as DataDiriSiswaRingkas[], konteks?.nama, konteks?.kelas)
      if (baris) return baris
    }
    return null
  }

  const { data: daftar, error } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .eq('nomor_induk_sekolah', kunci)
    .limit(20)
  if (!error && daftar?.length) {
    return pilihBarisDiriTerbaik(daftar as DataDiriSiswaRingkas[], konteks?.nama, konteks?.kelas)
  }

  const digit = hanyaDigit(kunci)
  if (digit && digit !== kunci) {
    const ulang = await supabase.from('data_diri_siswa').select(KOLOM_DIRI).eq('nomor_induk_sekolah', digit).limit(20)
    if (ulang.data?.length) {
      return pilihBarisDiriTerbaik(ulang.data as DataDiriSiswaRingkas[], konteks?.nama, konteks?.kelas)
    }
  }

  if (kunci.length >= 3) {
    const { data: longgar } = await supabase
      .from('data_diri_siswa')
      .select(KOLOM_DIRI)
      .ilike('nomor_induk_sekolah', `${kunci.replace(/[%_]/g, '')}%`)
      .limit(10)
    const tepat = (longgar || []).filter(
      (row) => hanyaDigit(teks(row.nomor_induk_sekolah)) === hanyaDigit(kunci),
    ) as DataDiriSiswaRingkas[]
    if (tepat.length) return pilihBarisDiriTerbaik(tepat, konteks?.nama, konteks?.kelas)
  }
  return null
}

async function ambilDataDiriNamaKelas(nama: string, kelas: string) {
  const n = teks(nama)
  const k = teks(kelas)
  if (!n || !k) return null
  const { data: tepat } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .eq('nama_lengkap', n)
    .eq('kelas', k)
    .limit(1)
    .maybeSingle()
  if (tepat) return tepat as DataDiriSiswaRingkas
  const kn = normKelas(k)
  const kataAwal = n.split(/\s+/)[0] || n
  const { data: daftar } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .eq('kelas', k)
    .ilike('nama_lengkap', `%${kataAwal.replace(/[%_]/g, '')}%`)
    .limit(40)
  if (daftar?.length) {
    const pilih = pilihBarisDiriTerbaik(daftar as DataDiriSiswaRingkas[], n, k)
    if (pilih) return pilih
  }
  const { data: longgarKelas } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .ilike('nama_lengkap', `%${kataAwal.replace(/[%_]/g, '')}%`)
    .limit(40)
  return pilihBarisDiriTerbaik(
    (longgarKelas || []).filter((row) => normKelas(teks(row.kelas)) === kn) as DataDiriSiswaRingkas[],
    n,
    k,
  )
}

async function ambilDataDiriNamaFuzzy(nama: string) {
  const n = teks(nama)
  if (!n) return null
  const { data: tepat } = await supabase.from('data_diri_siswa').select(KOLOM_DIRI).eq('nama_lengkap', n).limit(1).maybeSingle()
  if (tepat) return tepat as DataDiriSiswaRingkas
  const kataPertama = n.split(/\s+/)[0] || n
  const { data: daftar } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .ilike('nama_lengkap', `%${kataPertama}%`)
    .limit(25)
  return pilihBarisDiriTerbaik((daftar || []) as DataDiriSiswaRingkas[], n)
}

async function ambilNisnDariSiswa(idSiswa: string) {
  const id = teks(idSiswa)
  if (!id) return { nis: '', nisn: '' }
  const { data } = await supabase.from('siswa').select('nis').eq('id_siswa', id).maybeSingle()
  const baris = data as { nis?: string } | null
  return { nis: teks(baris?.nis), nisn: '' }
}

function nisUntukCetak(input: {
  nisSiswa?: string
  dariSiswa?: string
  nomorIndukDiri?: string
  idSiswa?: string
}) {
  const dariDiri = teks(input.nomorIndukDiri)
  const kandidat = [input.nisSiswa, input.dariSiswa, input.idSiswa].map(teks).filter(Boolean)
  const nonGenerik = kandidat.find((n) => {
    const d = hanyaDigit(n)
    return d && d !== '2441'
  })
  return dariDiri || nonGenerik || kandidat[0] || NIS_PREFIX_DEFAULT
}

/**
 * Gabungkan NIS/NISN dari `siswa` dan `data_diri_siswa` (beberapa strategi pencocokan).
 */
export async function resolveIdentitasSiswaCetak(input: {
  idSiswa?: string
  nama?: string
  kelas?: string
  nis?: string
  nisn?: string
}): Promise<IdentitasSiswaCetak> {
  const id = teks(input.idSiswa)
  const nama = teks(input.nama)
  const kelas = teks(input.kelas)
  const nisSiswa = teks(input.nis)
  const nisnHint = teks(input.nisn)

  const dariSiswa = id ? await ambilNisnDariSiswa(id) : { nis: '', nisn: '' }
  const konteks: KonteksCocokDiri = { nama, kelas }

  let diri: DataDiriSiswaRingkas | null = null
  if (nama && kelas) diri = await ambilDataDiriNamaKelas(nama, kelas)
  if (!diri && (nisnHint || dariSiswa.nisn)) {
    diri = await ambilBarisDataDiri(nisnHint || dariSiswa.nisn, 'nisn', konteks)
  }
  for (const nomor of kandidatNomorInduk(nisSiswa, dariSiswa.nis, id)) {
    const baris = await ambilBarisDataDiri(nomor, 'nomor_induk_sekolah', konteks)
    if (baris) {
      diri = baris
      if (nisnDariBaris(baris)) break
    }
  }
  if (!diri && nama) diri = await ambilDataDiriNamaFuzzy(nama)

  const nis = nisUntukCetak({
    nisSiswa,
    dariSiswa: dariSiswa.nis,
    nomorIndukDiri: teks(diri?.nomor_induk_sekolah),
    idSiswa: id,
  })
  const nisn10 = nisnDariBaris(diri) || normalkanNisn10(nisnHint || dariSiswa.nisn)

  return {
    nis: normalkanNis(nis),
    nisn: nisn10,
  }
}

const KOLOM_ABSEN_KELAS = [
  'id_siswa,nama_siswa,kelas,unit,id_ortu,no_absen,nomor_absen,absen',
  'id_siswa,nama_siswa,kelas,unit,id_ortu,no_absen,nomor_absen',
  'id_siswa,nama_siswa,kelas,unit,id_ortu,no_absen',
  'id_siswa,nama_siswa,kelas,unit,id_ortu',
  'id_siswa,nama_siswa,kelas,unit',
] as const

/** No. absen wajar per kelas (bukan ID wali/global seperti 420). */
const MAKS_NO_ABSEN_KELAS = 99

function angkaAbsenKelas(mentah: string) {
  const angka = Number(String(mentah).replace(/[^\d]/g, ''))
  if (!Number.isFinite(angka) || angka <= 0 || angka > MAKS_NO_ABSEN_KELAS) return ''
  return String(Math.trunc(angka))
}

/** No. absen dari kolom eksplisit di baris siswa (tanpa `id_ortu`). */
export function noAbsenDariBarisSiswa(row?: Record<string, unknown> | null) {
  if (!row) return ''
  for (const kunci of ['no_absen', 'nomor_absen', 'absen'] as const) {
    const dariKolom = angkaAbsenKelas(teks(row[kunci]))
    if (dariKolom) return dariKolom
  }
  return ''
}

function kunciKelas(nilai: string) {
  return teks(nilai).toUpperCase().replace(/[^A-Z0-9]/g, '')
}

async function daftarSiswaKelasUnit(kelas: string, unit: string) {
  const k = teks(kelas)
  if (!k) return [] as Record<string, unknown>[]
  const unitKanon = kanonNamaUnit(unit) || teks(unit)
  for (const kolom of KOLOM_ABSEN_KELAS) {
    const tepat = await supabase.from('siswa').select(kolom).eq('kelas', k).order('nama_siswa', { ascending: true })
    if (tepat.error) {
      if (/column|schema cache|does not exist/i.test(tepat.error.message || '')) continue
      return []
    }
    let data = tepat.data || []
    if (data.length === 0) {
      const longgar = await supabase.from('siswa').select(kolom).ilike('kelas', `${k.replace(/[%_]/g, '')}%`)
      if (!longgar.error && longgar.data?.length) data = longgar.data
    }
    const semua = excludeAlumniSiswa(data as { kelas?: string }[]) as Record<string, unknown>[]
    const sekamar = semua.filter((row) => kunciKelas(teks(row.kelas)) === kunciKelas(k))
    const seunit = unitKanon
      ? sekamar.filter((row) => unitSama(String(row.unit ?? ''), unitKanon))
      : sekamar
    const roster = seunit.length > 0 ? seunit : sekamar
    const aktif = saringMuridAktif(roster as BarisSiswaMin[])
    return urutkanSiswaAbsenResmi(aktif, k) as Record<string, unknown>[]
  }
  return []
}

const cacheAbsenKelas = new Map<string, { at: number; daftar: Record<string, unknown>[] }>()
const UMUR_CACHE_ABSEN_MS = 5 * 60 * 1000

async function daftarSiswaKelasUnitCached(kelas: string, unit: string) {
  const k = `${kanonNamaUnit(unit) || teks(unit)}|${teks(kelas)}`
  const sekarang = Date.now()
  const ada = cacheAbsenKelas.get(k)
  if (ada && sekarang - ada.at < UMUR_CACHE_ABSEN_MS) return ada.daftar
  const daftar = await daftarSiswaKelasUnit(kelas, unit)
  cacheAbsenKelas.set(k, { at: sekarang, daftar })
  return daftar
}

function nisAbsenDariInput(input: { idSiswa?: string; nis?: string; baris?: Record<string, unknown> | null }) {
  const dariParam = teks(input.nis)
  if (dariParam) return dariParam
  const dariBaris = teks(input.baris?.nis)
  if (dariBaris) return dariBaris
  const id = teks(input.idSiswa)
  if (id && /^\d{3,12}$/.test(id)) return id
  return ''
}

/** No. Absen rapor HQ: slot tetap dari daftar resmi per NIS/nama — bukan indeks daftar aktif yang bergeser. */
export async function resolveNoAbsenSiswaCetak(input: {
  idSiswa?: string
  kelas?: string
  unit?: string
  baris?: Record<string, unknown> | null
  nis?: string
}) {
  const id = teks(input.idSiswa)
  const kelas = teks(input.kelas)
  const namaBaris = teks(input.baris?.nama_siswa)
  const nisBaris = nisAbsenDariInput(input)
  const punyaResmi = kelasPakaiUrutanAbsenResmi(kelas)

  const resmi = (nama?: string, nis?: string) => nomorAbsenResmiUntukNama(nama || namaBaris, kelas, nis || nisBaris)

  let resmiAwal = resmi()
  if (!resmiAwal && id && kelas) {
    const daftar = await daftarSiswaKelasUnitCached(kelas, teks(input.unit))
    const barisKelas =
      daftar.find((row) => teks(row.id_siswa) === id) ||
      (nisBaris ? daftar.find((row) => teks(row.nis) === nisBaris) : undefined)
    if (barisKelas) {
      const nama = teks(barisKelas.nama_siswa) || namaBaris
      const nis = teks(barisKelas.nis) || nisBaris
      resmiAwal = resmi(nama, nis)
    }
  }

  if (resmiAwal) return resmiAwal

  if (punyaResmi) {
    const dariKolom = noAbsenDariBarisSiswa(input.baris)
    if (dariKolom && dariKolom === resmi(namaBaris, nisBaris)) return dariKolom
    return ''
  }

  const dariKolom = noAbsenDariBarisSiswa(input.baris)
  if (dariKolom) return dariKolom

  if (id && kelas) {
    const daftar = await daftarSiswaKelasUnitCached(kelas, teks(input.unit))
    if (daftar.length) {
      const barisKelas =
        daftar.find((row) => teks(row.id_siswa) === id) ||
        (nisBaris ? daftar.find((row) => teks(row.nis) === nisBaris) : undefined)
      const kunci = barisKelas ? teks(barisKelas.id_siswa) : id
      let indeks = daftar.findIndex((row) => teks(row.id_siswa) === kunci)
      if (indeks < 0 && nisBaris) {
        indeks = daftar.findIndex((row) => teks(row.nis) === nisBaris)
      }
      if (indeks >= 0) return String(indeks + 1)
    }
  }

  return ''
}