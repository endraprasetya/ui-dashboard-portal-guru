import { labelPembimbingDariDaftarPeran, labelPembimbingDariRole, roleDariSesiPengguna } from '@/lib/label-pembimbing'
import { fetchPejabatUntukCetak, type PejabatCetak } from '@/lib/setting-cetak'
import { normalisasiGelarNama } from '@/lib/format-nama-gelar'
import { resolveIdentitasSiswaCetak } from '@/lib/identitas-siswa-cetak'
import { supabase } from '@/lib/supabase'
import { namaSuratArab } from '@/lib/surah-arab'
import { fetchAllSurah, cariSurah } from '@/lib/surah'
import {
  TABEL_DETAIL_RAPOR,
  TABEL_HEADER_RAPOR,
  formatKelasRapor,
  judulAsesmenTahfidz,
  nilaiRaporTahfidz,
  nilaiRataRataSurah,
  nilaiSurah,
  noAbsenDariKode,
  periodeAjaranSekarang,
} from '@/lib/rapor-tahfidz-nilai'
import {
  angkaKelas,
  hitungNilaiTarget,
  posisiDariNama,
  posisiTerbaik,
  type PosisiHafalan,
} from '@/lib/target-tahfidz'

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

function posisiDariSetoran(surahs: Awaited<ReturnType<typeof fetchAllSurah>>, row: Record<string, unknown>): PosisiHafalan | null {
  const nama = teks(row.surah_ziyadah) || teks(row.hafalan_baru)
  const ayat = [teks(row.ayat_selesai), teks(row.ayat_mulai), teks(row.rentang_ayat)].filter(Boolean).join('-')
  return posisiDariNama(surahs, nama, ayat)
}

/** Layout padat/rapat hanya bila jumlah surah dinilai > ambang ini (≤ ambang = margin normal). */
export const BATAS_SURAH_LAYOUT_PADAT = 20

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
  const lengkap = await query.order('updated_at', { ascending: false }).limit(5)
  if (!lengkap.error) {
    const rows = lengkap.data || []
    return rows.find((row) => row.tahun_ajaran === tahunAjaran && row.semester === semester) || rows[0] || null
  }
  if (!/nilai_target/i.test(lengkap.error.message || '')) return null

  let cadangan = supabase.from(TABEL_HEADER_RAPOR).select(kolomDasar).eq('id_siswa', id)
  if (asesmen) cadangan = cadangan.eq('jenis_asesmen', asesmen)
  const { data } = await cadangan.order('updated_at', { ascending: false }).limit(5)
  const rows = data || []
  return rows.find((row) => row.tahun_ajaran === tahunAjaran && row.semester === semester) || rows[0] || null
}

export async function fetchCetakRaporTahfidz(idSiswa: string, asesmen?: string): Promise<DataCetakRaporTahfidz | null> {
  const id = teks(idSiswa)
  if (!id) return null

  const kolomSiswaLengkap = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,nisn,id_ortu'
  const kolomSiswaDasar = 'id_siswa,nama_siswa,kelas,unit,id_pembimbing,nis,id_ortu'
  let barisSiswa: Record<string, unknown> | null = null
  const siswaLengkap = await supabase.from('siswa').select(kolomSiswaLengkap).eq('id_siswa', id).maybeSingle()
  if (!siswaLengkap.error && siswaLengkap.data) {
    barisSiswa = siswaLengkap.data as Record<string, unknown>
  } else if (siswaLengkap.error && /nisn|column|schema cache/i.test(siswaLengkap.error.message || '')) {
    const siswaDasar = await supabase.from('siswa').select(kolomSiswaDasar).eq('id_siswa', id).maybeSingle()
    if (siswaDasar.error || !siswaDasar.data) return null
    barisSiswa = siswaDasar.data as Record<string, unknown>
  } else {
    return null
  }

  const { tahunAjaran, semester } = periodeAjaranSekarang()
  const header = await ambilHeaderCetak(id, teks(asesmen), tahunAjaran, semester)

  const [{ data: detail }, surahs, identitas, setoranRes] = await Promise.all([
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
    supabase
      .from('setoran_tahfidz')
      .select('hafalan_baru,ayat_mulai,ayat_selesai,surah_ziyadah,tanggal')
      .eq('id_siswa', id)
      .order('tanggal', { ascending: false })
      .limit(80),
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

  const kelasAngka = angkaKelas(teks(barisSiswa.kelas))
  const kandidat: PosisiHafalan[] = []
  for (const row of setoranRes.data || []) {
    const posisi = posisiDariSetoran(surahs, row as Record<string, unknown>)
    if (posisi) kandidat.push(posisi)
  }
  for (const row of baris) {
    const posisi = posisiDariNama(surahs, row.namaSurat, row.rentangAyat)
    if (posisi) kandidat.push(posisi)
  }
  const posisiCapaian = posisiTerbaik(kelasAngka || 1, kandidat)
  const hasilTarget = hitungNilaiTarget(teks(barisSiswa.kelas), posisiCapaian, surahs)
  const nilaiRataRata = nilaiRataRataSurah(baris.map((row) => row.nilaiSurat))
  const angkaTargetHeader =
    header?.nilai_target == null || header?.nilai_target === '' ? NaN : Number(header.nilai_target)
  const nilaiTarget = Number.isFinite(angkaTargetHeader) ? angkaTargetHeader : hasilTarget.poin
  const nilaiRapor = nilaiRaporTahfidz(nilaiRataRata, nilaiTarget)
  const capaianTarget = teksNarasi(header?.capaian_target)
  const motivasi = teksNarasi(header?.motivasi)
  const capaianKompetensi = teksNarasi(header?.capaian_kompetensi)

  return {
    siswa: {
      idSiswa: id,
      nama: teks(barisSiswa.nama_siswa),
      nis: identitas.nis,
      nisn: identitas.nisn,
      noAbsen: noAbsenDariKode(teks(barisSiswa.id_ortu)),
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
    predikat: teks(header?.predikat),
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
