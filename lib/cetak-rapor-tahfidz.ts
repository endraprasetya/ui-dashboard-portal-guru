import {
  labelPembimbingDariRole,
  labelPembimbingDariRoleDanNama,
  roleDariSesiPengguna,
} from '@/lib/label-pembimbing'
import { sinkronNiyKepsek } from '@/lib/kepala-sekolah'
import { fetchPejabatUntukCetak, type PejabatCetak } from '@/lib/setting-cetak'
import { namaTampilPembimbingRapor, normalisasiGelarNama } from '@/lib/format-nama-gelar'
import { resolveIdentitasSiswaCetak, resolveNoAbsenSiswaCetak } from '@/lib/identitas-siswa-cetak'
import { normNamaPembimbing } from '@/lib/niy-pembimbing'
import { daftarPembimbing } from '@/lib/siswa'
import { supabase } from '@/lib/supabase'
import { namaSuratArab } from '@/lib/surah-arab'
import { fetchAllSurah, cariSurah } from '@/lib/surah'
import {
  TABEL_DETAIL_RAPOR,
  TABEL_HEADER_RAPOR,
  formatKelasRapor,
  gabungNilaiTargetHeader,
  judulAsesmenTahfidz,
  nilaiRaporTahfidz,
  nilaiTargetDariHeaderBaris,
  nilaiRataRataSurah,
  nilaiSurah,
  tampilkanCapaianTarget,
  periodeAjaranSekarang,
  predikatNilai,
} from '@/lib/rapor-tahfidz-nilai'

export type BarisCetakRaporTahfidz = {
  juz: string
  nomorSurat: string
  namaSurat: string
  namaArab: string
  rentangAyat: string
  kesalahanKelancaran: number
  nilaiKelancaran: number
  nilaiTajwid: number
  nilaiAdab: number
  nilaiSurat: number | null
}

export function denganPenandatanganSesi<T extends { siswa: { pembimbing: string; labelPembimbing?: string } }>(data: T): T {
  if (typeof window === 'undefined') return data
  try {
    const mentah = window.localStorage.getItem('user_session')
    const user = mentah ? JSON.parse(mentah) : null
    const peran = String(user?.role || '').toLowerCase()
    if (!user || peran.includes('kepala')) return data
    const nama = normalisasiGelarNama(String(user.nama_lengkap || user.nama || '').trim())
    if (!nama) return data
    if (String(data.siswa.pembimbing || '').trim()) return data
    return {
      ...data,
      siswa: {
        ...data.siswa,
        pembimbing: nama,
        labelPembimbing: labelPembimbingDariRole(user.role || roleDariSesiPengguna()),
      },
    }
  } catch {
    return data
  }
}

export type DataCetakRaporTahfidz = {
  siswa: {
    idSiswa: string
    nama: string
    nis: string
    nisn: string
    noAbsen: string
    kelas: string
    kelasTampil: string
    unit: string
    pembimbing: string
    labelPembimbing: string
  }
  asesmen: string
  judulAsesmen: string
  semester: string
  tahunAjaran: string
  judulTahunAjaran: string
  tanggalCetak: string
  nilaiRataRata: number | null
  nilaiTarget: number | null
  nilaiRapor: number | null
  predikat: string
  capaianKompetensi: string
  capaianTarget: string
  motivasi: string
  detail: BarisCetakRaporTahfidz[]
  kepsek: PejabatCetak
  lokasi: string
}

function teks(value: unknown) {
  const hasil = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!hasil || hasil === '-' || hasil.toLowerCase() === 'null') return ''
  return hasil
}

/** Narasi guru: jangan meratakan spasi/baris baru, agar cetak sama dengan isian form. */
function teksNarasi(value: unknown) {
  const hasil = String(value ?? '').trim()
  if (!hasil || hasil === '-' || hasil.toLowerCase() === 'null') return ''
  return hasil
}

function angka(value: unknown) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

/**
 * Lebih dari ambang ini: rapor 2 halaman (baris 25pt, catatan + TTD di halaman 2).
 * Jumlah surah <= ambang ini: WAJIB 1 halaman, tanpa page break sebelum catatan/TTD.
 */
export const BATAS_SURAH_LAYOUT_PADAT = 20

/** Tinggi baris tabel surah saat rapor ≤20 surah (satu halaman) — Times New Roman 12pt. */
export const TINGGI_BARIS_TABEL_SURAH_SATU_HALAMAN_PT = 20

/** Tinggi baris tabel surah saat >20 surah atau layout dua halaman — Times New Roman 12pt. */
export const TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PT = 25

/** @deprecated Gunakan tinggiBarisTabelSurahPt(jumlahSurah) */
export const TINGGI_BARIS_TABEL_SURAH_PT = TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PT

/** Alias px setara baris satu halaman pada layar. */
export const TINGGI_BARIS_TABEL_SURAH_PX = TINGGI_BARIS_TABEL_SURAH_SATU_HALAMAN_PT

export const TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PX = TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PT

/** Jarak vertikal tabel catatan → blok tanda tangan (mm, setara CSS cetak). */
export const JARAK_CATATAN_TTD_MM = 18

/** Margin atas halaman 2 rapor dua halaman: 2,54 cm (1 in). */
export const MARGIN_ATAS_HALAMAN_2_MM = 25.4

export function tingkatKelasRaporHq(kelas?: string | null) {
  const sumber = String(kelas || '').trim()
  const angka = Number(
    sumber.match(/^(\d+)/)?.[1] ??
      sumber.match(/kelas\s*(\d+)/i)?.[1] ??
      sumber.match(/^(\d+)\s*\(/)?.[1] ??
      NaN,
  )
  return Number.isFinite(angka) ? angka : 0
}

/** Kelas 3–6: cetak Print wajib satu halaman (tanpa page break sebelum catatan/TTD). */
export function raporHqWajibSatuHalamanCetak(kelas?: string | null) {
  const tingkat = tingkatKelasRaporHq(kelas)
  return tingkat >= 3 && tingkat <= 6
}

export type NarasiPenutupRaporHq = {
  capaianKompetensi?: string
  capaianTarget?: string
  motivasi?: string
}

function perkiraanTinggiPenutupRaporMm(narasi?: NarasiPenutupRaporHq) {
  const tinggiBarisNarasi = 6.35
  const tinggiKotakMin = 12
  let total = 12
  for (const isi of [narasi?.capaianKompetensi, narasi?.capaianTarget, narasi?.motivasi]) {
    const panjang = String(isi || '-').trim().length
    const baris = Math.max(1, Math.ceil(panjang / 62))
    total += Math.max(tinggiKotakMin, 5 + baris * tinggiBarisNarasi)
  }
  total += JARAK_CATATAN_TTD_MM + 46
  return total
}

/** Hanya jumlah surah di atas 20 yang pindah ke layout dua halaman. */
export function raporSurahDuaHalaman(jumlahSurah: number) {
  return jumlahSurah > BATAS_SURAH_LAYOUT_PADAT
}

function perkiraanCatatanMm(narasi?: NarasiPenutupRaporHq) {
  let total = 0
  for (const isi of [narasi?.capaianKompetensi, narasi?.capaianTarget, narasi?.motivasi]) {
    const baris = Math.max(1, Math.ceil(String(isi || '-').trim().length / 70))
    total += Math.max(11, 4 + baris * 6.35)
  }
  return total
}

/** Perkiraan tinggi cetak lembar satu halaman (padding termasuk), untuk memilih tinggi baris. */
export function perkiraanTinggiSatuHalamanMm(jumlahSurah: number, narasi?: NarasiPenutupRaporHq, tinggiBarisPt = 20) {
  const tinggiBaris = (tinggiBarisPt / 72) * 25.4
  const barisTabel = Math.max(jumlahSurah, 1) + 4
  const header = 46
  const jarakTabelCatatan = 8
  const jarakCatatanTtd = JARAK_CATATAN_TTD_MM
  const tandaTangan = 38
  const padding = 20
  return header + barisTabel * tinggiBaris + jarakTabelCatatan + perkiraanCatatanMm(narasi) + jarakCatatanTtd + tandaTangan + padding
}

export function tinggiBarisTabelSurahPt(jumlahSurah: number, _narasi?: NarasiPenutupRaporHq) {
  if (raporSurahDuaHalaman(jumlahSurah)) return TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PT
  return TINGGI_BARIS_TABEL_SURAH_SATU_HALAMAN_PT
}

export function perkiraanTinggiRaporMm(
  jumlahSurah: number,
  narasi?: NarasiPenutupRaporHq,
  tinggiBarisPt?: number,
) {
  const pt = tinggiBarisPt ?? tinggiBarisTabelSurahPt(jumlahSurah)
  const tinggiBaris = (pt / 72) * 25.4
  const barisTabel = Math.max(jumlahSurah, 1) + 4
  return 55 + 14 + barisTabel * tinggiBaris + perkiraanTinggiPenutupRaporMm(narasi)
}

/**
 * Catatan + tanda tangan pindah ke halaman 2 hanya jika jumlah surah lebih dari 20.
 * 1–20 surah tidak pernah mendapat page break sebelum blok penutup.
 */
export function penutupRaporHalamanBerikutnya(
  _kelas: string,
  jumlahSurah: number,
  _narasi?: NarasiPenutupRaporHq,
) {
  return raporSurahDuaHalaman(jumlahSurah)
}

/** Rapor HQ yang dicetak dua halaman (penutup di halaman 2); layout 1 halaman tidak pakai ini. */
export function raporHqCetakDuaHalaman(kelas: string, jumlahSurah: number, narasi?: NarasiPenutupRaporHq) {
  return penutupRaporHalamanBerikutnya(kelas, jumlahSurah, narasi)
}

export function tinggiBarisTabelSurahMm(jumlahSurah = 0, narasi?: NarasiPenutupRaporHq) {
  return (tinggiBarisTabelSurahPt(jumlahSurah, narasi) / 72) * 25.4
}

export function marginAtasLanjutanCetakMm(penutupDiHalamanBerikutnya: boolean) {
  if (penutupDiHalamanBerikutnya) return MARGIN_ATAS_HALAMAN_2_MM
  return 14
}

type BarisUserPembimbing = { target_id?: string | null; username?: string | null; nama_lengkap?: string | null; role?: unknown }

function namaGuruCocokMateri(namaUser: string, namaMateri: string) {
  const a = normNamaPembimbing(normalisasiGelarNama(namaUser))
  const b = normNamaPembimbing(normalisasiGelarNama(namaMateri))
  if (!a || !b) return false
  return a === b || a.includes(b) || b.includes(a)
}

async function ambilGuruPembimbingSatu(targetId: string, denganRole: boolean): Promise<BarisUserPembimbing | null> {
  const id = teks(targetId)
  if (!id) return null
  const pilih = denganRole ? 'target_id,username,nama_lengkap,role' : 'target_id,username,nama_lengkap'
  let hasil = await supabase.from('users').select(pilih).eq('target_id', id).maybeSingle()
  if (!hasil.error && hasil.data) return hasil.data as BarisUserPembimbing
  hasil = await supabase.from('users').select(pilih).eq('username', id).maybeSingle()
  if (!hasil.error && hasil.data) return hasil.data as BarisUserPembimbing
  return null
}

/** Satu target_id pembina: kolom `target_id` siswa, atau token tunggal `id_pembimbing`, atau cocok guru materi ujian. */
async function targetIdPembimbingCetakRapor(opts: {
  barisSiswa: Record<string, unknown>
  idSiswa: string
  asesmen: string
}) {
  const dariKolom = teks(opts.barisSiswa.target_id)
  if (dariKolom) return dariKolom

  const tokens = daftarPembimbing(teks(opts.barisSiswa.id_pembimbing))
  if (tokens.length === 1) return tokens[0]

  const kodeAsesmen = teks(opts.asesmen)
  let permintaan = supabase.from('materi_ujian_tahfidz').select('guru').eq('id_siswa', opts.idSiswa).limit(40)
  if (kodeAsesmen) permintaan = permintaan.eq('asesmen', kodeAsesmen)
  const { data: materi } = await permintaan
  const namaMateri = Array.from(new Set((materi || []).map((row) => teks(row.guru)).filter(Boolean)))

  if (namaMateri.length >= 1 && tokens.length > 1) {
    const pilih = 'target_id,username,nama_lengkap'
    let hasil = await supabase.from('users').select(pilih).in('target_id', tokens)
    if ((hasil.data || []).length === 0) hasil = await supabase.from('users').select(pilih).in('username', tokens)
    const daftarGuru = (hasil.data || []) as BarisUserPembimbing[]
    for (const row of daftarGuru) {
      const nama = teks(row.nama_lengkap)
      if (nama && namaMateri.some((g) => namaGuruCocokMateri(nama, g))) {
        return teks(row.target_id) || teks(row.username) || tokens[0]
      }
    }
    if (namaMateri.length === 1) return namaMateri[0]
  }

  return tokens[0] || ''
}

async function resolvePembimbingCetakRapor(opts: {
  barisSiswa: Record<string, unknown>
  idSiswa: string
  asesmen: string
}) {
  const targetId = await targetIdPembimbingCetakRapor(opts)
  let labelPembimbing = labelPembimbingDariRole(roleDariSesiPengguna())
  let pembimbing = ''
  if (!targetId) return { pembimbing, labelPembimbing }

  let guru = await ambilGuruPembimbingSatu(targetId, true)
  if (!guru) guru = await ambilGuruPembimbingSatu(targetId, false)
  if (guru) {
    pembimbing = namaTampilPembimbingRapor(teks(guru.nama_lengkap))
    if (!pembimbing) pembimbing = teks(guru.target_id) || teks(guru.username) || targetId
    labelPembimbing = labelPembimbingDariRoleDanNama(guru.role, pembimbing)
    return { pembimbing, labelPembimbing }
  }

  pembimbing = /^U\d/i.test(targetId) ? targetId : namaTampilPembimbingRapor(targetId) || targetId
  labelPembimbing = labelPembimbingDariRoleDanNama('', pembimbing)
  return { pembimbing, labelPembimbing }
}

/** Kertas F4 portrait untuk cetak & ekspor PDF Rapor HQ. */
export const UKURAN_KERTAS_RAPOR_HQ_MM = { lebar: 215, tinggi: 330 } as const

/** Lebar kolom tabel nilai (mm), selaras dengan layout jsPDF & lembar HTML. */
export const LEBAR_KOLOM_TABEL_RAPOR_HQ_MM = [11, 15, 54, 27, 21, 15, 15, 13, 14] as const

export function persenLebarKolomTabelRaporHq() {
  const total = LEBAR_KOLOM_TABEL_RAPOR_HQ_MM.reduce((a, b) => a + b, 0)
  return LEBAR_KOLOM_TABEL_RAPOR_HQ_MM.map((w) => `${((100 * w) / total).toFixed(4)}%`)
}

export function gayaLebarKolomTabelRaporHqCss(pilihTabel = '.lembar-rapor .tabel-nilai') {
  const total = LEBAR_KOLOM_TABEL_RAPOR_HQ_MM.reduce((a, b) => a + b, 0)
  return LEBAR_KOLOM_TABEL_RAPOR_HQ_MM.map(
    (w, i) => `${pilihTabel} col:nth-child(${i + 1}) { width: ${((100 * w) / total).toFixed(4)}%; }`,
  ).join('\n  ')
}

/** Tanggal pengesahan seragam pada tanda tangan cetak Rapor HQ. Perbarui tiap periode asesmen. */
export const TANGGAL_PENGESAHAN_RAPOR_HQ = '19 Desember 2026'

export function tempatTanggalPengesahanRaporHq(lokasi?: string) {
  const tempat = String(lokasi || '').trim() || 'Nogosari'
  return `${tempat}, ${TANGGAL_PENGESAHAN_RAPOR_HQ}`
}

async function ambilHeaderCetak(id: string, asesmen: string, tahunAjaran: string, semester: string) {
  const kolomLengkap =
    'id_ujian_tahfidz,id_siswa,jenis_asesmen,tahun_ajaran,semester,nilai_akhir,predikat,capaian_kompetensi,capaian_target,motivasi,nilai_target,updated_at'
  const kolomDasar =
    'id_ujian_tahfidz,id_siswa,jenis_asesmen,tahun_ajaran,semester,nilai_akhir,predikat,capaian_kompetensi,capaian_target,motivasi,updated_at'

  let query = supabase.from(TABEL_HEADER_RAPOR).select(kolomLengkap).eq('id_siswa', id)
  if (asesmen) query = query.eq('jenis_asesmen', asesmen)
  let lengkap = await query.order('updated_at', { ascending: false }).limit(5)
  if (asesmen && !lengkap.error && !(lengkap.data || []).length) {
    lengkap = await supabase
      .from(TABEL_HEADER_RAPOR)
      .select(kolomLengkap)
      .eq('id_siswa', id)
      .ilike('jenis_asesmen', `%${asesmen.replace(/[%_]/g, '')}%`)
      .order('updated_at', { ascending: false })
      .limit(5)
  }
  if (!lengkap.error) {
    const rows = (lengkap.data || []) as Array<{
      tahun_ajaran?: string
      semester?: string
      nilai_target?: unknown
      updated_at?: string | null
      [key: string]: unknown
    }>
    const utama = rows.find((row) => row.tahun_ajaran === tahunAjaran && row.semester === semester) || rows[0] || null
    if (!utama) return null
    const targetGabung = gabungNilaiTargetHeader(rows)
    return targetGabung !== '' ? { ...utama, nilai_target: targetGabung } : utama
  }
  if (!/nilai_target/i.test(lengkap.error.message || '')) return null

  let cadangan = supabase.from(TABEL_HEADER_RAPOR).select(kolomDasar).eq('id_siswa', id)
  if (asesmen) cadangan = cadangan.eq('jenis_asesmen', asesmen)
  const { data } = await cadangan.order('updated_at', { ascending: false }).limit(5)
  const rows = (data || []) as Array<{
    tahun_ajaran?: string
    semester?: string
    capaian_target?: unknown
    updated_at?: string | null
    [key: string]: unknown
  }>
  const utama = rows.find((row) => row.tahun_ajaran === tahunAjaran && row.semester === semester) || rows[0] || null
  if (!utama) return null
  const targetGabung = gabungNilaiTargetHeader(rows)
  return targetGabung !== '' ? { ...utama, nilai_target: targetGabung } : utama
}

export async function fetchCetakRaporTahfidz(idSiswa: string, asesmen?: string): Promise<DataCetakRaporTahfidz | null> {
  const id = teks(idSiswa)
  if (!id) return null

  const kolomSiswaLengkap =
    'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,nisn,id_ortu,no_absen,nomor_absen,absen'
  const kolomSiswaTarget = kolomSiswaLengkap.replace('id_pembimbing,', 'id_pembimbing,target_id,')
  const kolomSiswaTanpaAbsen = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,nisn,id_ortu'
  const kolomSiswaTanpaAbsenTarget = kolomSiswaTanpaAbsen.replace('id_pembimbing,', 'id_pembimbing,target_id,')
  const kolomSiswaDasar = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,id_ortu'
  let barisSiswa: Record<string, unknown> | null = null
  for (const kolom of [
    kolomSiswaTarget,
    kolomSiswaLengkap,
    kolomSiswaTanpaAbsenTarget,
    kolomSiswaTanpaAbsen,
    kolomSiswaDasar,
  ]) {
    const hasil = await supabase.from('siswa').select(kolom).eq('id_siswa', id).maybeSingle()
    if (!hasil.error && hasil.data) {
      barisSiswa = hasil.data as unknown as Record<string, unknown>
      break
    }
    if (!/column|schema cache|does not exist/i.test(hasil.error?.message || '')) break
  }
  if (!barisSiswa) return null

  const { tahunAjaran, semester } = periodeAjaranSekarang()
  const header = await ambilHeaderCetak(id, teks(asesmen), tahunAjaran, semester)

  const [{ data: detail }, surahs, identitas] = await Promise.all([
    header
      ? supabase
          .from(TABEL_DETAIL_RAPOR)
          .select(
            'nama_surat,rentang_ayat,kesalahan_kelancaran,nilai_kelancaran,kesalahan_mad,kesalahan_dengung,kesalahan_makhraj,nilai_tajwid,nilai_adab',
          )
          .eq('header_id', header.id_ujian_tahfidz)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    fetchAllSurah(),
    resolveIdentitasSiswaCetak({
      idSiswa: id,
      nama: teks(barisSiswa.nama_siswa),
      kelas: teks(barisSiswa.kelas),
      nis: teks(barisSiswa.nis),
      nisn: teks(barisSiswa.nisn),
    }),
  ])

  const noAbsen = await resolveNoAbsenSiswaCetak({
    idSiswa: id,
    kelas: teks(barisSiswa.kelas),
    unit: teks(barisSiswa.unit),
    baris: barisSiswa,
    nis: identitas.nis,
  })

  const kodeAsesmenCetak = teks(header?.jenis_asesmen) || teks(asesmen)
  const { pembimbing, labelPembimbing } = await resolvePembimbingCetakRapor({
    barisSiswa,
    idSiswa: id,
    asesmen: kodeAsesmenCetak,
  })

  const pejabat = await fetchPejabatUntukCetak({
    unit: teks(barisSiswa.unit),
    kelas: teks(barisSiswa.kelas),
    idSiswa: id,
    namaSiswa: teks(barisSiswa.nama_siswa),
    guruPengampu: pembimbing,
  })

  const baris: BarisCetakRaporTahfidz[] = (detail || []).map((row) => {
    const namaSurat = teks(row.nama_surat)
    const surah = cariSurah(surahs, namaSurat)
    const mappedNilai = {
      namaSurat,
      rentangAyat: teks(row.rentang_ayat),
      kesalahanKelancaran: angka(row.kesalahan_kelancaran),
      nilaiKelancaran: angka(row.nilai_kelancaran),
      kesalahanMad: angka(row.kesalahan_mad),
      kesalahanDengung: angka(row.kesalahan_dengung),
      kesalahanMakhraj: angka(row.kesalahan_makhraj),
      nilaiTajwid: angka(row.nilai_tajwid),
      nilaiAdab: angka(row.nilai_adab),
    }
    return {
      juz: surah ? String(surah.juz) : '',
      nomorSurat: surah ? String(surah.nomor_surat) : '',
      namaSurat,
      namaArab: namaSuratArab(surah?.nomor_surat),
      rentangAyat: mappedNilai.rentangAyat,
      kesalahanKelancaran: mappedNilai.kesalahanKelancaran,
      nilaiKelancaran: mappedNilai.nilaiKelancaran,
      nilaiTajwid: mappedNilai.nilaiTajwid,
      nilaiAdab: mappedNilai.nilaiAdab,
      nilaiSurat: nilaiSurah(mappedNilai),
    }
  })

  baris.sort((a, b) => Number(b.nomorSurat || 0) - Number(a.nomorSurat || 0))

  const nilaiRataRata = nilaiRataRataSurah(baris.map((row) => row.nilaiSurat))
  const nilaiTarget = nilaiTargetDariHeaderBaris(header)
  const nilaiRapor = nilaiRaporTahfidz(nilaiRataRata, nilaiTarget)
  const predikatDariRapor = nilaiRapor != null ? predikatNilai(nilaiRapor) : ''
  const capaianTarget = tampilkanCapaianTarget(teksNarasi(header?.capaian_target))
  const motivasi = teksNarasi(header?.motivasi)
  const capaianKompetensi = teksNarasi(header?.capaian_kompetensi)

  return {
    siswa: {
      idSiswa: id,
      nama: teks(barisSiswa.nama_siswa),
      nis: identitas.nis,
      nisn: identitas.nisn,
      noAbsen,
      kelas: teks(barisSiswa.kelas),
      kelasTampil: formatKelasRapor(teks(barisSiswa.kelas)),
      unit: teks(barisSiswa.unit),
      pembimbing,
      labelPembimbing,
    },
    asesmen: teks(header?.jenis_asesmen) || teks(asesmen),
    judulAsesmen: judulAsesmenTahfidz(teks(header?.jenis_asesmen) || teks(asesmen), teks(header?.semester) || semester),
    semester: teks(header?.semester) || semester,
    tahunAjaran: teks(header?.tahun_ajaran) || tahunAjaran,
    judulTahunAjaran: `TAHUN AJARAN ${teks(header?.tahun_ajaran) || tahunAjaran}`,
    tanggalCetak: TANGGAL_PENGESAHAN_RAPOR_HQ,
    nilaiRataRata,
    nilaiTarget,
    nilaiRapor,
    predikat: predikatDariRapor || teks(header?.predikat),
    capaianKompetensi,
    capaianTarget,
    motivasi,
    detail: baris,
    kepsek: {
      ...pejabat.kepsek,
      nama: normalisasiGelarNama(pejabat.kepsek.nama),
      niy: sinkronNiyKepsek(pejabat.kepsek.nama, pejabat.kepsek.niy),
    },
    lokasi: pejabat.lokasi || teks(barisSiswa.unit) || 'Nogosari',
  }
}
