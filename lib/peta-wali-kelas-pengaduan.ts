import { opsiFilterRombelEkstra, ROMBEL_EKSTRA_4_6 } from '@/lib/ekstrakurikuler'
import { adalahKepalaSekolah } from '@/lib/kepala-sekolah'
import { normalKelas, namaPengujiCocok, teacherDisplayName } from '@/lib/qiroah'

/** Pemetaan resmi wali kelas 1A–6D (tanpa mengubah `role` di tabel user). */
export const WALI_KELAS_PENGADUAN: Record<string, string> = {
  '1A': 'Irvan Dwi Raharjo, S.Ds',
  '1B': 'Wisono, S.Pd',
  '1C': 'Ima Karmila Karim, S.Pd.I',
  '1D': 'Warsi, S.Pd',
  '2A': 'Haryono, S.Pd',
  '2B': 'Heru Purnomo, S.Pd',
  '2C': 'Novitasari, S.Sos',
  '2D': 'Dwi Mei Supianti, S.Pd',
  '3A': 'Daffa Arifian Zaky, S.Pd',
  '3B': 'Muqorrobin, S.Pd',
  '3C': 'Suginem, S.Pd',
  '3D': 'Ambar Novitasari, S.Pd',
  '4A': 'Musa Abdulloh',
  '4B': 'Yulianto, S.Pd',
  '4C': 'Shabrina Silmi',
  '4D': 'Titik Dwi Retno Palupi, A.Md.Kes',
  '5A': 'Andreas Haryanto, S.Pd',
  '5B': 'Muhammad Arifin, S.Pd',
  '5C': 'Erni Fasichah, S.Pd',
  '5D': 'Riskha Fatmaningrum, S.Pd',
  '6A': 'Muhamad Musthofa Imtikhan',
  '6B': 'Ery Kristyono, S.Pd',
  '6C': 'Siswati, S.Pd',
  '6D': 'Imilda, S.Si',
}

export const WAKA_PENGADUAN = [
  { kunci: 'waka:kurikulum', jabatan: 'Waka Kurikulum', label: 'Waka Kurikulum' },
  { kunci: 'waka:kesiswaan', jabatan: 'Waka Kesiswaan', label: 'Waka Kesiswaan' },
  { kunci: 'waka:sarpras', jabatan: 'Waka Sarana Prasarana', label: 'Waka Sarana Prasarana' },
  { kunci: 'waka:aik', jabatan: 'Waka AIK / Tahfidz', label: 'Waka AIK / Tahfidz' },
] as const

export type OpsiPenerusanPengaduan = {
  kunci: string
  nama: string
  jabatan: string
  label: string
}

const KELAS_WALI = Object.keys(WALI_KELAS_PENGADUAN).sort((a, b) =>
  a.localeCompare(b, undefined, { numeric: true }),
)

export function daftarOpsiPenerusanPengaduan(): OpsiPenerusanPengaduan[] {
  const wali: OpsiPenerusanPengaduan[] = KELAS_WALI.map((kelas) => {
    const nama = WALI_KELAS_PENGADUAN[kelas]
    return {
      kunci: `wk:${kelas}`,
      nama,
      jabatan: `Wali kelas ${kelas}`,
      label: `${kelas} — ${nama}`,
    }
  })
  const waka: OpsiPenerusanPengaduan[] = WAKA_PENGADUAN.map((baris) => ({
    kunci: baris.kunci,
    nama: '',
    jabatan: baris.jabatan,
    label: baris.label,
  }))
  return [...wali, ...waka]
}

export function opsiPenerusanDariKunci(kunci: string): OpsiPenerusanPengaduan | null {
  const k = String(kunci || '').trim()
  if (!k) return null
  return daftarOpsiPenerusanPengaduan().find((item) => item.kunci === k) || null
}

export function normalKelasAnakPengaduan(kelas?: string) {
  const mentah = String(kelas || '').trim()
  if (!mentah) return ''
  const kandidat = mentah.match(/\b[1-6]\s*[A-Da-d]\b/)?.[0] || mentah
  return normalKelas(kandidat)
}

export function opsiWaliKelasDariKelasAnak(kelasAnak: string): OpsiPenerusanPengaduan | null {
  const kelas = normalKelasAnakPengaduan(kelasAnak)
  if (!kelas || !WALI_KELAS_PENGADUAN[kelas]) return null
  return opsiPenerusanDariKunci(`wk:${kelas}`)
}

export function teksTujuanPenerusan(opsi: OpsiPenerusanPengaduan) {
  if (opsi.nama) return `${opsi.jabatan} · ${opsi.nama}`
  return opsi.jabatan
}

/** Kolom `penerima_jenis` + `penerima_kelas` → kunci internal dropdown (`wk:1A`, `waka:kurikulum`). */
export function kunciDariPenerimaSkema(penerimaJenis: string, penerimaKelas: string) {
  const jenis = String(penerimaJenis || '').trim().toLowerCase()
  const kelas = normalKelas(penerimaKelas)
  if (jenis === 'wali_kelas' && kelas) return `wk:${kelas}`
  if (jenis === 'waka' && kelas) return `waka:${kelas.toLowerCase()}`
  if (jenis.startsWith('waka:')) return jenis
  if (jenis.startsWith('wk:')) return jenis
  return ''
}

export function skemaPenerimaDariOpsi(opsi: OpsiPenerusanPengaduan) {
  if (opsi.kunci.startsWith('wk:')) {
    return {
      penerima_jenis: 'wali_kelas',
      penerima_kelas: opsi.kunci.slice(3),
      penerima_nama: opsi.nama || null,
    }
  }
  const slug = opsi.kunci.replace(/^waka:/, '')
  return {
    penerima_jenis: 'waka',
    penerima_kelas: slug,
    penerima_nama: opsi.nama || null,
  }
}

const WAKA_ROLE: { kunci: string; pola: RegExp }[] = [
  { kunci: 'waka:kurikulum', pola: /kurikulum/i },
  { kunci: 'waka:kesiswaan', pola: /kesiswaan/i },
  { kunci: 'waka:sarpras', pola: /sarana|sarpras|prasarana/i },
  { kunci: 'waka:aik', pola: /\baik\b|tahfidz|tahfid/i },
]

export function kunciPenerimaUntukGuru(user?: unknown): string[] {
  const nama = teacherDisplayName(user)
  const kunci = new Set<string>()
  for (const [kelas, guru] of Object.entries(WALI_KELAS_PENGADUAN)) {
    if (namaPengujiCocok(nama, guru)) kunci.add(`wk:${kelas}`)
  }
  const role = String((user as { role?: string })?.role || '')
  for (const baris of WAKA_ROLE) {
    if (baris.pola.test(role)) kunci.add(baris.kunci)
  }
  return [...kunci]
}

export function guruMenerimaPengaduan(
  user: unknown,
  input: {
    penerimaKunci?: string
    penerimaJenis?: string
    penerimaKelas?: string
    penerimaNama?: string
    tujuanPenerusan?: string
    statusAlur?: string
  },
) {
  if (input.statusAlur !== 'diteruskan') return false
  const kunci =
    String(input.penerimaKunci || '').trim() ||
    kunciDariPenerimaSkema(input.penerimaJenis || '', input.penerimaKelas || '')
  const milik = kunciPenerimaUntukGuru(user)
  if (kunci && milik.includes(kunci)) return true
  const namaGuru = teacherDisplayName(user)
  const namaPenerima = String(input.penerimaNama || '').trim()
  if (namaPenerima && namaPengujiCocok(namaGuru, namaPenerima)) return true
  const tujuan = String(input.tujuanPenerusan || '').trim()
  if (tujuan) {
    if (namaPengujiCocok(namaGuru, tujuan)) return true
    for (const [kelas, guru] of Object.entries(WALI_KELAS_PENGADUAN)) {
      if (milik.includes(`wk:${kelas}`) && tujuan.includes(kelas)) return true
      if (namaPengujiCocok(namaGuru, guru) && tujuan.includes(kelas)) return true
    }
    for (const baris of WAKA_PENGADUAN) {
      if (milik.includes(baris.kunci) && tujuan.toLowerCase().includes(baris.jabatan.toLowerCase().slice(5))) return true
    }
  }
  return false
}

export function guruBerpotensiMenerimaPengaduan(user?: unknown) {
  return kunciPenerimaUntukGuru(user).length > 0
}

/** Kelas binaan wali kelas resmi (1A–6D) untuk akun yang cocok dengan pemetaan pengaduan. */
export function kelasBinaanWaliKelas(user?: unknown): string[] {
  return kunciPenerimaUntukGuru(user)
    .filter((k) => k.startsWith('wk:'))
    .map((k) => k.slice(3))
    .filter((k) => WALI_KELAS_PENGADUAN[k])
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
}

export function adalahWaliKelasTerpetakan(user?: unknown) {
  return kelasBinaanWaliKelas(user).length > 0
}

const ROMBEL_EKSTRA_WALI = new Set(['4A', '4B', '4C', '4D', '5A', '5B', '5C', '5D', '6A', '6B', '6C', '6D'])

/** Rombel wali kelas resmi jenjang 4A–6D untuk akun yang cocok dengan pemetaan. */
export function kelasBinaanWaliKelasEkstra(user?: unknown): string[] {
  return kelasBinaanWaliKelas(user)
    .map((k) => normalKelas(k))
    .filter((k) => ROMBEL_EKSTRA_WALI.has(k))
}

/** Rombel awal filter ekstra: wali kelas 4A–6D jika terpetakan, selain itu `semua`. */
export function rombelEkstraDefaultUntukGuru(user?: unknown): string {
  const binaan = kelasBinaanWaliKelasEkstra(user)
  if (binaan.length >= 1) return binaan[0]
  if (adalahKepalaSekolah(user as { role?: string })) return 'semua'
  return 'semua'
}

/** Menu/halaman ekstrakurikuler: wali kelas 4A–6D atau kepala sekolah (pantau lintas rombel). */
export function bolehAksesMenuEkstrakurikuler(user?: unknown) {
  return kelasBinaanWaliKelasEkstra(user).length > 0 || adalahKepalaSekolah(user as { role?: string })
}

export function bolehFilterSemuaRombelEkstra(user?: unknown) {
  return adalahKepalaSekolah(user as { role?: string })
}

/** Opsi dropdown filter rombel di UI ekstra. */
export function opsiFilterRombelUntukGuru(user?: unknown) {
  const binaan = kelasBinaanWaliKelasEkstra(user)
  if (bolehFilterSemuaRombelEkstra(user)) return opsiFilterRombelEkstra()
  if (binaan.length > 0) return binaan.map((r) => ({ value: r, label: r }))
  return []
}

/** Kunci filter efektif (wali tidak boleh `semua` / rombel orang lain). */
export function kelasTerikatEkstra(user?: unknown, filter?: string) {
  const binaan = kelasBinaanWaliKelasEkstra(user).map((k) => normalKelas(k))
  const f = normalKelas(String(filter || ''))
  if (binaan.length === 1) return binaan[0]
  if (binaan.length > 1) return binaan.includes(f) ? f : binaan[0]
  if (bolehFilterSemuaRombelEkstra(user)) return filter || 'semua'
  return 'semua'
}

/** Daftar rombel untuk query Supabase (hemat egress). */
export function rombelQueryEkstra(user?: unknown, filterKelas?: string): string[] {
  const terikat = kelasTerikatEkstra(user, filterKelas)
  if (terikat !== 'semua') return [terikat]
  if (bolehFilterSemuaRombelEkstra(user)) {
    if (/^\d$/.test(String(filterKelas || ''))) {
      const jenjang = Number(filterKelas)
      return ROMBEL_EKSTRA_4_6.filter((r) => jenjangDariRombel(r) === jenjang)
    }
    if (filterKelas && filterKelas !== 'semua') {
      const k = normalKelas(filterKelas)
      return ROMBEL_EKSTRA_4_6.includes(k as (typeof ROMBEL_EKSTRA_4_6)[number]) ? [k] : [...ROMBEL_EKSTRA_4_6]
    }
    return [...ROMBEL_EKSTRA_4_6]
  }
  return []
}

function jenjangDariRombel(rombel: string) {
  return parseInt(normalKelas(rombel).replace(/\D/g, ''), 10) || 0
}