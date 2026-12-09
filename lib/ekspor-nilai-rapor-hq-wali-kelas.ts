import { PILIHAN_ASESMEN_RAPOR_HQ, normalAsesmen } from '@/lib/kepsek-rapor-hq'
import { nomorAbsenResmiUntukBaris, siapkanDaftarSiswaModulAktif, type BarisSiswaMin } from '@/lib/siswa-kelas-aktif'
import {
  formatNilaiTarget,
  nilaiRaporTahfidz,
  nilaiTargetDariHeaderBaris,
  periodeAjaranSekarang,
  TABEL_HEADER_RAPOR,
} from '@/lib/rapor-tahfidz-nilai'
import { supabase } from '@/lib/supabase'
import { unitLogin, unitSama } from '@/lib/siswa'

export { PILIHAN_ASESMEN_RAPOR_HQ }

export type BarisEksporNilaiHq = {
  noAbsen: string
  nama: string
  asesmen: string
  tahunPelajaran: string
  nilaiHq: string
}

export function teksTahunPelajaranEkspor(tahunAjaran: string, semester: string) {
  const ta = String(tahunAjaran || '').trim()
  const sem = String(semester || '').trim()
  if (ta && sem) return `TAHUN AJARAN ${ta} · Semester ${sem}`
  if (ta) return `TAHUN AJARAN ${ta}`
  return ''
}

export async function muatBarisEksporNilaiHqWaliKelas(opts: {
  kelas: string
  asesmen: string
  unit?: string | null
}): Promise<{ baris: BarisEksporNilaiHq[]; tahunPelajaran: string; galat?: string }> {
  const kelas = String(opts.kelas || '').trim()
  const kodeAsesmen = normalAsesmen(opts.asesmen)
  const unit = unitLogin({ unit: opts.unit || undefined, sekolah: opts.unit || undefined })
  if (!kelas) return { baris: [], tahunPelajaran: '', galat: 'Kelas binaan belum ditentukan.' }

  const { tahunAjaran, semester } = periodeAjaranSekarang()
  const tahunPelajaran = teksTahunPelajaranEkspor(tahunAjaran, semester)

  const { data: siswaMentah, error: galatSiswa } = await supabase
    .from('siswa')
    .select('id_siswa,nama_siswa,kelas,unit,nis')
    .eq('kelas', kelas)
    .not('kelas', 'ilike', '%Alumni%')
    .limit(500)

  if (galatSiswa) {
    return { baris: [], tahunPelajaran, galat: 'Data siswa kelas belum dapat dimuat.' }
  }

  const siswaUnit = (siswaMentah || []).filter((row) => {
    if (unit && !unitSama(row.unit, unit)) return false
    return true
  }) as BarisSiswaMin[]

  const siswa = siapkanDaftarSiswaModulAktif(siswaUnit, { kelas })
  if (siswa.length === 0) {
    return { baris: [], tahunPelajaran, galat: 'Tidak ada siswa aktif di kelas ini untuk unit Anda.' }
  }

  const ids = siswa.map((row) => String(row.id_siswa))
  type HeaderNilaiHq = {
    nilai_akhir: number | null
    nilai_target?: unknown
    capaian_target?: unknown
  }
  const petaHeader = new Map<string, HeaderNilaiHq>()
  const ukuran = 80
  for (let i = 0; i < ids.length; i += ukuran) {
    const bagian = ids.slice(i, i + ukuran)
    let kueri = supabase
      .from(TABEL_HEADER_RAPOR)
      .select('id_siswa,nilai_akhir,nilai_target,capaian_target')
      .eq('tahun_ajaran', tahunAjaran)
      .eq('semester', semester)
      .eq('jenis_asesmen', kodeAsesmen)
      .in('id_siswa', bagian)
    let { data, error } = await kueri
    if (error && /nilai_target/i.test(error.message || '')) {
      const ulang = await supabase
        .from(TABEL_HEADER_RAPOR)
        .select('id_siswa,nilai_akhir,capaian_target')
        .eq('tahun_ajaran', tahunAjaran)
        .eq('semester', semester)
        .eq('jenis_asesmen', kodeAsesmen)
        .in('id_siswa', bagian)
      data = ulang.data
      error = ulang.error
    }
    if (error) {
      return { baris: [], tahunPelajaran, galat: 'Nilai rapor HQ belum dapat dimuat.' }
    }
    for (const row of data || []) {
      petaHeader.set(String(row.id_siswa), {
        nilai_akhir: row.nilai_akhir == null ? null : Number(row.nilai_akhir),
        nilai_target: 'nilai_target' in row ? row.nilai_target : undefined,
        capaian_target: row.capaian_target,
      })
    }
  }

  const baris: BarisEksporNilaiHq[] = siswa.map((row) => {
    const header = petaHeader.get(String(row.id_siswa))
    const rata =
      header?.nilai_akhir != null && Number.isFinite(header.nilai_akhir) ? header.nilai_akhir : null
    const target = nilaiTargetDariHeaderBaris(header)
    const rapor = nilaiRaporTahfidz(rata, target)
    const teksRapor = rapor != null ? formatNilaiTarget(rapor) : ''
    return {
      noAbsen: nomorAbsenResmiUntukBaris(row),
      nama: String(row.nama_siswa || '').trim(),
      asesmen: kodeAsesmen,
      tahunPelajaran,
      nilaiHq: teksRapor === '-' ? '' : teksRapor,
    }
  })

  return { baris, tahunPelajaran }
}

export async function unduhExcelNilaiRaporHqWaliKelas(opts: {
  kelas: string
  asesmen: string
  unit?: string | null
}) {
  const { baris, galat } = await muatBarisEksporNilaiHqWaliKelas(opts)
  if (galat) return { galat }
  if (baris.length === 0) return { galat: 'Tidak ada baris untuk diekspor.' }

  const XLSX = await import('xlsx')
  const header = [['No (No Absen)', 'Nama', 'Asesmen', 'Tahun Pelajaran', 'Nilai HQ']]
  const isi = baris.map((row) => [row.noAbsen, row.nama, row.asesmen, row.tahunPelajaran, row.nilaiHq])
  const lembar = XLSX.utils.aoa_to_sheet([...header, ...isi])
  lembar['!cols'] = [{ wch: 8 }, { wch: 36 }, { wch: 12 }, { wch: 28 }, { wch: 10 }]
  const buku = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(buku, lembar, 'Nilai HQ')
  const kelasAman = opts.kelas.replace(/[^\w-]+/g, '_')
  const asesmenAman = normalAsesmen(opts.asesmen).replace(/\s+/g, '_')
  XLSX.writeFile(buku, `Nilai_Rapor_HQ_${kelasAman}_${asesmenAman}.xlsx`)
  return { galat: null as string | null }
}