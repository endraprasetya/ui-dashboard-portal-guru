import type { RincianTagihan, SiswaTunggakan } from '@/lib/keuangan-tipe'
import {
  adalahAsasITagihan,
  adalahCateringTagihan,
  adalahEkskulTagihan,
  adalahPsbTagihan,
  adalahSyahriahTagihan,
  BATAS_TUNGGAKAN_PSB_KELAS_1_PUTRA,
  BATAS_TUNGGAKAN_PSB_KELAS_1_PUTRI,
  dalamBatasBulanSyarat,
  evaluasiSyaratAsas,
  jenisRombelAsas,
  labelBulanUrutTagihan,
  nomorJenjangKelas,
  TEKS_SYARAT_PSB_KELAS_1,
  type BarisSyaratAsas,
  type RekapSyaratAsas,
} from '@/lib/syarat-asas'

export const BATAS_BULAN_SPP_PENGAMBILAN_RAPOR = '2026-12'
export const LABEL_BATAS_SPP_PENGAMBILAN_RAPOR = 'Desember 2026'
export const BATAS_BULAN_KATERING_PENGAMBILAN_RAPOR = '2026-11'
export const LABEL_BATAS_KATERING_PENGAMBILAN_RAPOR = 'November 2026'
export const JUDUL_PERIODE_PENGAMBILAN_RAPOR = 'Semester Ganjil Tahun Ajaran 2026/2027'

export type StatusPengambilanRaporAsas = 'Lunas Pengambilan Rapor ASAS' | 'Belum Lunas Pengambilan Rapor ASAS'

export type BarisPengambilanRaporAsas = BarisSyaratAsas & {
  status: StatusPengambilanRaporAsas
}

export type RekapPengambilanRaporAsas = RekapSyaratAsas & {
  labelBatasSpp: string
  labelBatasKatering: string
  periodeSyarat: string
  siswa: BarisPengambilanRaporAsas[]
}

function teks(nilai: string | undefined) {
  return String(nilai || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Hanya TKA yang dikecualikan dari syarat pengambilan rapor (buku Semester I tetap dinilai). */
export function dikecualikanSyaratPengambilanRapor(kode: string, item: string): boolean {
  const k = String(kode || '').trim().toUpperCase()
  const n = teks(item)
  if (k === 'L25003' || k === 'L26003') return true
  if (/\btka\b/.test(n)) return true
  if (n.includes('test kemampuan akademik') || n.includes('tes kemampuan akademik')) return true
  if (n.includes('modul tka')) return true
  return false
}

export function adalahBukuSemesterITagihan(kode: string, item: string) {
  const k = kode.toUpperCase()
  const n = teks(item)
  const buku = k.startsWith('BPL') || /\bbuku\b/.test(n)
  if (!buku) return false
  if (/semester\s*(2|ii|dua)\b|genap\b/.test(n)) return false
  if (/semester\s*(1|i|satu)\b|gasal\b/.test(n)) return true
  if (k.startsWith('BPL')) return true
  return /\bbuku\b/.test(n)
}

function gabungKeterangan(itemBelum: string[]) {
  return itemBelum.join('; ')
}

/**
 * Syarat pengambilan rapor Semester Ganjil TA 2026/2027.
 * Rincian tagihan siswa di modal tidak diubah (TKA tetap tampil, hanya tidak menghalangi kelulusan syarat).
 */
export function evaluasiSyaratPengambilanRaporAsas(
  siswa: Pick<SiswaTunggakan, 'nis' | 'nama' | 'kelas' | 'aktif' | 'yatim'>,
  rincian: RincianTagihan[],
): BarisPengambilanRaporAsas {
  const relevan = rincian.filter((item) => item.jumlah > 0 && !dikecualikanSyaratPengambilanRapor(item.kode, item.item))
  const itemBelum: string[] = []

  const syahriah = relevan.filter(
    (item) =>
      adalahSyahriahTagihan(item.kode, item.item) &&
      dalamBatasBulanSyarat(BATAS_BULAN_SPP_PENGAMBILAN_RAPOR, item),
  )
  if (syahriah.length > 0) {
    itemBelum.push(`SPP/Syahriah s.d. ${LABEL_BATAS_SPP_PENGAMBILAN_RAPOR} (${labelBulanUrutTagihan(syahriah).join(', ')})`)
  }

  const asasI = relevan.filter((item) => adalahAsasITagihan(item.kode, item.item))
  if (asasI.length > 0) {
    itemBelum.push('Biaya ASAS I')
  }

  const catering = relevan.filter(
    (item) =>
      adalahCateringTagihan(item.kode, item.item) &&
      dalamBatasBulanSyarat(BATAS_BULAN_KATERING_PENGAMBILAN_RAPOR, item),
  )
  if (catering.length > 0) {
    itemBelum.push(
      `Catering s.d. ${LABEL_BATAS_KATERING_PENGAMBILAN_RAPOR} (${labelBulanUrutTagihan(catering).join(', ')})`,
    )
  }

  const ekskul = relevan.filter((item) => adalahEkskulTagihan(item.kode, item.item))
  if (ekskul.length > 0) {
    itemBelum.push('Ekstrakurikuler')
  }

  const psb = relevan.filter((item) => adalahPsbTagihan(item.kode, item.item))
  const jenjang = nomorJenjangKelas(siswa.kelas)
  const kelas1 = jenjang === 1
  if (psb.length > 0) {
    const sisa = psb.reduce((jumlah, item) => jumlah + Math.max(item.jumlah, 0), 0)
    if (kelas1) {
      const jenis = jenisRombelAsas(siswa.kelas)
      const batas = jenis === 'Putri' ? BATAS_TUNGGAKAN_PSB_KELAS_1_PUTRI : BATAS_TUNGGAKAN_PSB_KELAS_1_PUTRA
      // Kelas 1: lolos bila sisa PSB < batas (putra < 2.312.000, putri < 2.400.000).
      if (sisa >= batas) itemBelum.push(TEKS_SYARAT_PSB_KELAS_1)
    } else if (sisa > 0) {
      itemBelum.push('PSB belum lunas')
    }
  }

  const buku = relevan.filter((item) => adalahBukuSemesterITagihan(item.kode, item.item))
  if (buku.length > 0) {
    itemBelum.push('Buku Semester I')
  }

  const lunas = itemBelum.length === 0
  return {
    nis: siswa.nis,
    nama: siswa.nama,
    kelas: siswa.kelas,
    aktif: siswa.aktif,
    yatim: siswa.yatim,
    lunas,
    status: lunas ? 'Lunas Pengambilan Rapor ASAS' : 'Belum Lunas Pengambilan Rapor ASAS',
    itemBelum,
    keterangan: lunas ? '—' : gabungKeterangan(itemBelum),
  }
}

export function saringSiswaPengambilanRaporAsas(
  daftar: BarisPengambilanRaporAsas[],
  opsi: { lunas: boolean; kelas?: string },
) {
  return daftar
    .filter((baris) => baris.lunas === opsi.lunas)
    .filter((baris) => !opsi.kelas || opsi.kelas === 'semua' || baris.kelas === opsi.kelas)
    .sort(
      (a, b) =>
        a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.nama.localeCompare(b.nama, 'id'),
    )
}
