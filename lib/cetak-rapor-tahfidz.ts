import { labelPembimbingDariDaftarPeran, labelPembimbingDariRole, roleDariSesiPengguna } from '@/lib/label-pembimbing'
import { fetchPejabatUntukCetak, type PejabatCetak } from '@/lib/setting-cetak'
import { normalisasiGelarNama } from '@/lib/format-nama-gelar'
import { resolveIdentitasSiswaCetak, resolveNoAbsenSiswaCetak } from '@/lib/identitas-siswa-cetak'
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
 * Di atas ambang ini rapor tidak lagi dipaksakan muat satu halaman.
 * Margin tetap normal; catatan dan tanda tangan pindah utuh ke halaman berikutnya.
 */
export const BATAS_SURAH_LAYOUT_PADAT = 20

/** Tinggi baris/kotak tabel surah (px, setara CSS cetak). */
export const TINGGI_BARIS_TABEL_SURAH_PX = 25

/** Sama untuk layout dua halaman agar konsisten. */
export const TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PX = 25

/** Margin atas halaman 2 rapor dua halaman: 2,54 cm (1 in). */
export const MARGIN_ATAS_HALAMAN_2_MM = 25.4

export function penutupRaporHalamanBerikutnya(kelas: string, jumlahSurah: number) {
  const sumber = String(kelas || '').trim()
  const tingkat = Number(sumber.match(/^(\d+)/)?.[1] ?? sumber.match(/kelas\s*(\d+)/i)?.[1])
  return tingkat === 1 || jumlahSurah > BATAS_SURAH_LAYOUT_PADAT
}

/** Rapor HQ yang dicetak dua halaman (penutup di halaman 2); layout 1 halaman tidak pakai ini. */
export function raporHqCetakDuaHalaman(kelas: string, jumlahSurah: number) {
  return penutupRaporHalamanBerikutnya(kelas, jumlahSurah)
}

export function tinggiBarisTabelSurahMm(duaHalaman: boolean) {
  const px = duaHalaman ? TINGGI_BARIS_TABEL_SURAH_DUA_HALAMAN_PX : TINGGI_BARIS_TABEL_SURAH_PX
  return (px * 25.4) / 96
}

export function marginAtasLanjutanCetakMm(duaHalaman: boolean, untukPenutupHalaman2: boolean) {
  if (duaHalaman && untukPenutupHalaman2) return MARGIN_ATAS_HALAMAN_2_MM
  return 14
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
  const kolomSiswaTanpaAbsen = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,nisn,id_ortu'
  const kolomSiswaDasar = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,id_ortu'
  let barisSiswa: Record<string, unknown> | null = null
  for (const kolom of [kolomSiswaLengkap, kolomSiswaTanpaAbsen, kolomSiswaDasar]) {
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

  const [{ data: detail }, surahs, identitas, noAbsen] = await Promise.all([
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
    resolveNoAbsenSiswaCetak({
      idSiswa: id,
      kelas: teks(barisSiswa.kelas),
      unit: teks(barisSiswa.unit),
      baris: barisSiswa,
    }),
  ])

  const idsPembimbing = teks(barisSiswa.id_pembimbing)
    .split(/[,;]/)
    .map((item) => item.trim())
    .filter(Boolean)

  let pembimbing = ''
  let labelPembimbing = labelPembimbingDariRole(roleDariSesiPengguna())
  if (idsPembimbing.length > 0) {
    const ambilGuru = async (kolom: 'target_id' | 'username', denganRole: boolean) => {
      const pilih = denganRole ? 'target_id,username,nama_lengkap,role' : 'target_id,username,nama_lengkap'
      return supabase.from('users').select(pilih).in(kolom, idsPembimbing)
    }
    let hasil = await ambilGuru('target_id', true)
    if (hasil.error && /role/i.test(hasil.error.message || '')) hasil = await ambilGuru('target_id', false)
    if ((hasil.data || []).length === 0) {
      let cadangan = await ambilGuru('username', true)
      if (cadangan.error && /role/i.test(cadangan.error.message || '')) cadangan = await ambilGuru('username', false)
      if ((cadangan.data || []).length > 0) hasil = cadangan
    }
    const guru = (hasil.data || []) as { nama_lengkap?: string | null; role?: unknown }[]
    pembimbing = guru
      .map((row) => normalisasiGelarNama(teks(row.nama_lengkap)))
      .filter(Boolean)
      .join(', ')
    if (guru.some((row) => row.role != null && String(row.role).trim())) {
      labelPembimbing = labelPembimbingDariDaftarPeran(guru.map((row) => row.role))
    }
  }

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
    },
    lokasi: pejabat.lokasi || teks(barisSiswa.unit) || 'Nogosari',
  }
}
