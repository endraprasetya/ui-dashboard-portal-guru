import { supabase } from '@/lib/supabase'
import { excludeAlumniSiswa, kanonNamaUnit, unitSama } from '@/lib/siswa'

export type DataDiriSiswaRingkas = {
  nomor_induk_sekolah?: string | null
  nisn?: string | null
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

const KOLOM_DIRI = 'nama_lengkap,kelas,nomor_induk_sekolah,nisn'

const NIS_PREFIX_DEFAULT = '2441'

function hanyaDigit(value: string) {
  return value.replace(/\D/g, '')
}

/** NISN 10 digit (padding nol di depan bila kurang); kosong jika tidak ada digit. */
export function normalkanNisn10(nisn?: string) {
  const digit = hanyaDigit(teks(nisn))
  if (!digit) return ''
  if (digit.length > 10) return digit.slice(-10)
  return digit.padStart(10, '0')
}

/** Prefix NIS (mis. 2441) dari kolom NIS atau `nomor_induk_sekolah`. */
export function normalkanNis(nis?: string) {
  const mentah = teks(nis)
  if (!mentah) return NIS_PREFIX_DEFAULT
  if (mentah.includes('/')) {
    const awal = teks(mentah.split('/')[0])
    const digitAwal = hanyaDigit(awal)
    if (digitAwal.length >= 4) return digitAwal.slice(0, 4)
    return awal || NIS_PREFIX_DEFAULT
  }
  const digit = hanyaDigit(mentah)
  if (digit.length >= 4 && digit.length <= 6) return digit.slice(0, 4)
  if (/^\d{4}$/.test(digit)) return digit
  if (digit.length > 10) return digit.slice(0, 4)
  return mentah.length <= 8 && digit ? digit : NIS_PREFIX_DEFAULT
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

async function ambilBarisDataDiri(nilai: string, kolom: 'nomor_induk_sekolah' | 'nisn' = 'nomor_induk_sekolah') {
  if (!teks(nilai)) return null
  const { data } = await supabase.from('data_diri_siswa').select(KOLOM_DIRI).eq(kolom, nilai).limit(1).maybeSingle()
  return (data as DataDiriSiswaRingkas | null) || null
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
  const { data: daftar } = await supabase
    .from('data_diri_siswa')
    .select(KOLOM_DIRI)
    .eq('kelas', k)
    .ilike('nama_lengkap', n)
    .limit(5)
  const target = normalNama(n)
  const cocok = (daftar || []).find((row) => normalNama(teks(row.nama_lengkap)) === target)
  return (cocok as DataDiriSiswaRingkas | undefined) || null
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
  const target = normalNama(n)
  const cocok = (daftar || []).find((row) => normalNama(teks(row.nama_lengkap)) === target)
  if (cocok) return cocok as DataDiriSiswaRingkas
  return (
    (daftar || []).find((row) => {
      const kandidat = normalNama(teks(row.nama_lengkap))
      return kandidat.includes(target) || target.includes(kandidat)
    }) as DataDiriSiswaRingkas | undefined
  ) || null
}

async function ambilNisnDariSiswa(idSiswa: string) {
  const id = teks(idSiswa)
  if (!id) return { nis: '', nisn: '' }
  const { data, error } = await supabase.from('siswa').select('nis,nisn').eq('id_siswa', id).maybeSingle()
  if (error && /nisn|column|schema cache/i.test(error.message || '')) {
    const { data: tanpaNisn } = await supabase.from('siswa').select('nis').eq('id_siswa', id).maybeSingle()
    return { nis: teks(tanpaNisn?.nis), nisn: '' }
  }
  const baris = data as { nis?: string; nisn?: string } | null
  return { nis: teks(baris?.nis), nisn: teks(baris?.nisn) }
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

  let diri: DataDiriSiswaRingkas | null = null
  const nomorCoba = [nisSiswa, dariSiswa.nis, id].filter((nilai, indeks, daftar) => teks(nilai) && daftar.indexOf(nilai) === indeks)
  for (const nomor of nomorCoba) {
    const baris = await ambilBarisDataDiri(nomor, 'nomor_induk_sekolah')
    if (baris) {
      diri = baris
      break
    }
  }
  if (!diri && (nisnHint || dariSiswa.nisn)) {
    diri = await ambilBarisDataDiri(nisnHint || dariSiswa.nisn, 'nisn')
  }
  if (!diri) diri = await ambilDataDiriNamaKelas(nama, kelas)
  if (!diri) diri = await ambilDataDiriNamaFuzzy(nama)

  const nis = nisSiswa || dariSiswa.nis || teks(diri?.nomor_induk_sekolah) || NIS_PREFIX_DEFAULT
  const nisn = teks(diri?.nisn) || nisnHint || dariSiswa.nisn
  const nisn10 = normalkanNisn10(nisn)

  return {
    nis: normalkanNis(nis),
    nisn: nisn10 || nisn,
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

/** Urutan absen 1..N di dalam kelas: nama siswa, bukan `id_ortu` global. */
function urutkanSiswaUntukAbsenKelas(a: Record<string, unknown>, b: Record<string, unknown>) {
  return teks(a.nama_siswa).localeCompare(teks(b.nama_siswa), 'id')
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
    return (seunit.length > 0 ? seunit : sekamar).sort(urutkanSiswaUntukAbsenKelas)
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

/** No. Absen rapor HQ: urutan 1..N per kelas & unit (sort absen kecil/abjad), bukan ID global. */
export async function resolveNoAbsenSiswaCetak(input: {
  idSiswa?: string
  kelas?: string
  unit?: string
  baris?: Record<string, unknown> | null
}) {
  const id = teks(input.idSiswa)
  const kelas = teks(input.kelas)
  if (id && kelas) {
    const daftar = await daftarSiswaKelasUnitCached(kelas, teks(input.unit))
    if (daftar.length) {
      const indeks = daftar.findIndex((row) => teks(row.id_siswa) === id)
      if (indeks >= 0) return String(indeks + 1)
    }
  }
  return noAbsenDariBarisSiswa(input.baris)
}