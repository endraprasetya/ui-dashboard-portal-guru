import { kelompokKelasHq } from '@/lib/pemeriksa-hq'
import { normalKelas } from '@/lib/qiroah'
import { periodeKurmer } from '@/lib/rapor-kurmer'

export type GenderEkstra = 'putra' | 'putri'
export type GenderKegiatan = GenderEkstra | 'keduanya'
export type StatusAbsensiEkstra = 'hadir' | 'izin' | 'sakit' | 'alfa'

export type KegiatanEkstra = {
  id: string
  kode: string
  nama: string
  gender: GenderKegiatan
  wajib: boolean
  urutan: number
}

export const KODE_KEPANDUAN = 'kepanduan'
export const KODE_DESAIN_GRAFIS = 'desain_grafis'

/** Rombel resmi cakupan ekstrakurikuler jenjang 4–6. */
export const ROMBEL_EKSTRA_4_6 = [
  '4A',
  '4B',
  '4C',
  '4D',
  '5A',
  '5B',
  '5C',
  '5D',
  '6A',
  '6B',
  '6C',
  '6D',
] as const

const SET_ROMBEL_EKSTRA_4_6 = new Set<string>(ROMBEL_EKSTRA_4_6)

export function rombelEkstra4s6(kelas?: string | null) {
  const k = normalKelas(String(kelas || ''))
  return SET_ROMBEL_EKSTRA_4_6.has(k)
}

export function opsiFilterRombelEkstra() {
  return [
    { value: 'semua', label: 'Semua rombel 4A–6D' },
    ...ROMBEL_EKSTRA_4_6.map((r) => ({ value: r, label: r })),
  ]
}

export function jenjangDariKelas(kelas?: string | null): number | null {
  const k = normalKelas(String(kelas || ''))
  const angka = parseInt(k.replace(/\D/g, ''), 10)
  if (Number.isFinite(angka) && angka >= 4 && angka <= 6) return angka
  const label = String(kelas || '').match(/(\d)/)?.[1]
  const n = label ? Number(label) : NaN
  if (n >= 4 && n <= 6) return n
  return null
}

export function dalamCakupanEkstra(kelas?: string | null) {
  return rombelEkstra4s6(kelas)
}

export function genderSiswaDariKelas(kelas?: string | null): GenderEkstra | null {
  const g = kelompokKelasHq(kelas)
  if (g === 'putra' || g === 'putri') return g
  const k = normalKelas(String(kelas || ''))
  if (/[AB]$/.test(k)) return 'putra'
  if (/[CD]$/.test(k)) return 'putri'
  return null
}

export function kegiatanCocokGender(kegiatan: Pick<KegiatanEkstra, 'gender'>, gender: GenderEkstra | null) {
  if (!gender) return kegiatan.gender === 'keduanya'
  if (kegiatan.gender === 'keduanya') return true
  return kegiatan.gender === gender
}

export function kelasCocokFilter(kelas: string, filter: string) {
  if (!filter || filter === 'semua') return dalamCakupanEkstra(kelas)
  const jenjang = jenjangDariKelas(kelas)
  if (/^\d$/.test(filter)) return jenjang === Number(filter)
  return normalKelas(kelas) === normalKelas(filter)
}

export function predikatNilaiEkstra(nilai: number | null | undefined) {
  if (nilai == null || !Number.isFinite(nilai)) return ''
  if (nilai >= 90) return 'SB'
  if (nilai >= 80) return 'B'
  if (nilai >= 70) return 'C'
  if (nilai >= 0) return 'PB'
  return ''
}

export function parseNilaiPraktek(raw: string) {
  const isi = raw.trim().replace(',', '.')
  if (!isi) return null
  const n = Number(isi)
  if (!Number.isFinite(n) || n < 0 || n > 100) return null
  return Math.round(n * 10) / 10
}

export function tahunAjaranEkstra() {
  return periodeKurmer().tahunAjaran
}

export function labelStatusAbsensi(status: StatusAbsensiEkstra) {
  const peta: Record<StatusAbsensiEkstra, string> = {
    hadir: 'Hadir',
    izin: 'Izin',
    sakit: 'Sakit',
    alfa: 'Alfa',
  }
  return peta[status] || status
}