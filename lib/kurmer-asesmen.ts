/** Konstanta asesmen Kurmer — modul terpisah agar tidak circular import dengan rapor-kurmer / kepala-sekolah. */

export const JENIS_ASESMEN_KURMER = ['ASTS', 'ASAS'] as const
export type JenisAsesmenKurmer = (typeof JENIS_ASESMEN_KURMER)[number]

export const PILIHAN_ASESMEN_RAPOR_KURMER = JENIS_ASESMEN_KURMER

export type PeriodeKurmer = {
  semester: '1' | '2'
  tahunAjaran: string
  labelSemester: string
}

export function periodeKurmer(date = new Date()): PeriodeKurmer {
  const bulan = date.getMonth() + 1
  const tahun = date.getFullYear()
  const gasal = bulan >= 7
  const awal = gasal ? tahun : tahun - 1
  return {
    semester: gasal ? '1' : '2',
    tahunAjaran: `${awal}/${awal + 1}`,
    labelSemester: gasal ? 'Gasal' : 'Genap',
  }
}