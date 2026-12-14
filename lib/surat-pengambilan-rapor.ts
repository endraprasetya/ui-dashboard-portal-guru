import { KEPALA_SEKOLAH } from '@/lib/kepala-sekolah'
import { rupiahKeringanan, type PengajuanKeringanan } from '@/lib/pengajuan-keringanan'

export const JUDUL_SURAT_PENGAMBILAN_RAPOR = 'SURAT REKOMENDASI PENGAMBILAN RAPOR'
export const TAHUN_PELAJARAN_BAWAAN = '2026/2027'
export const KEPALA_SURAT_PENGAMBILAN_RAPOR = {
  nama: KEPALA_SEKOLAH.nama.endsWith('.') ? KEPALA_SEKOLAH.nama : `${KEPALA_SEKOLAH.nama}.`,
  niy: KEPALA_SEKOLAH.niy,
}

export type DataSuratPengambilanRapor = {
  namaSiswa: string
  kelas: string
  nis: string
  namaWali: string
  kalimatTunggakan: string
  alasan: string
  cicilan: string
  target: string
  tahunPelajaran: string
  tanggalSurat: string
}

type SumberSurat = Pick<
  PengajuanKeringanan,
  | 'namaSiswa'
  | 'kelas'
  | 'nis'
  | 'namaWaliMurid'
  | 'nominalTunggakan'
  | 'alasanBelumLunas'
  | 'alasanPengajuan'
  | 'nominalCicilanPascaAsas'
  | 'nominalCicilanAngka'
  | 'nominalAngsuran'
  | 'rencanaPenyelesaian'
  | 'tanggalRencanaLunas'
  | 'dibuatPada'
  | 'diputuskanPada'
>

function teksAtauGaris(nilai: string) {
  const teks = nilai.trim()
  return teks || '—'
}

function tanggalJakarta(nilai?: string | null) {
  const teks = String(nilai || '').trim()
  if (!teks) return null
  const saat = new Date(teks)
  return Number.isNaN(saat.getTime()) ? null : saat
}

function bagianTanggal(saat: Date) {
  const bagian = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(saat)
  const [tahun, bulan] = bagian.split('-').map(Number)
  return { tahun, bulan }
}

function formatTanggalIndonesia(saat: Date, denganHari: boolean) {
  const teks = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: denganHari ? 'long' : undefined,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(saat)
  return teks.charAt(0).toUpperCase() + teks.slice(1)
}

function tahunPelajaranDariTanggal(saat: Date | null) {
  if (!saat) return TAHUN_PELAJARAN_BAWAAN
  const { tahun, bulan } = bagianTanggal(saat)
  if (!tahun || !bulan) return TAHUN_PELAJARAN_BAWAAN
  const awal = bulan >= 7 ? tahun : tahun - 1
  return `${awal}/${awal + 1}`
}

function rupiahDariAngka(nilai: number) {
  if (!Number.isFinite(nilai) || nilai <= 0) return ''
  return rupiahKeringanan(Math.round(nilai)).replace(/\s/g, '')
}

function pecahAlasanLama(teks: string) {
  const bersih = teks.replace(/^\[[^\]]+\]\s*/, '').trim()
  const cocok = bersih.match(/^Rp\s*([\d.]+)\.*\s*(.*)$/i)
  if (!cocok) return { nominal: '', alasan: bersih }
  return { nominal: rupiahDariTeks(cocok[1]), alasan: cocok[2].trim() }
}

/** Hanya teks alasan (tanpa prefix jenis pengajuan / nominal Rp). */
export function alasanMurniBelumMelunasi(teks: string) {
  const mentah = String(teks || '').trim()
  if (!mentah) return ''
  return pecahAlasanLama(mentah).alasan.trim()
}

function rupiahDariTeks(teks: string) {
  const digit = teks.replace(/[^\d]/g, '')
  if (!digit) return ''
  return rupiahDariAngka(Number(digit))
}

function cicilanSurat(item: SumberSurat) {
  const lama = pecahAlasanLama(item.alasanPengajuan)
  return (
    rupiahDariAngka(item.nominalCicilanAngka) ||
    rupiahDariTeks(item.nominalCicilanPascaAsas) ||
    lama.nominal ||
    rupiahDariAngka(item.nominalAngsuran) ||
    item.nominalCicilanPascaAsas.trim() ||
    '—'
  )
}

function alasanSurat(item: SumberSurat) {
  const dariKhusus = alasanMurniBelumMelunasi(item.alasanBelumLunas)
  if (dariKhusus) return dariKhusus
  const dariPengajuan = alasanMurniBelumMelunasi(item.alasanPengajuan)
  if (dariPengajuan) return dariPengajuan
  return '—'
}

function targetSurat(item: SumberSurat) {
  const rencana = item.rencanaPenyelesaian.trim()
  const dariRencana = tanggalJakarta(rencana)
  if (dariRencana) return formatTanggalIndonesia(dariRencana, true)
  if (rencana) return rencana
  const dariKolom = tanggalJakarta(item.tanggalRencanaLunas)
  if (dariKolom) return formatTanggalIndonesia(dariKolom, true)
  return '—'
}

export function dataSuratPengambilanRapor(item: SumberSurat, sekarang = new Date()): DataSuratPengambilanRapor {
  const diajukan = tanggalJakarta(item.dibuatPada)
  const diputuskan = tanggalJakarta(item.diputuskanPada) || sekarang
  const tanggalAcuan = diajukan || diputuskan
  const nominal = rupiahDariAngka(item.nominalTunggakan) || '—'
  const tanggalTunggakan = tanggalAcuan ? formatTanggalIndonesia(tanggalAcuan, false) : '—'
  return {
    namaSiswa: teksAtauGaris(item.namaSiswa),
    kelas: teksAtauGaris(item.kelas),
    nis: teksAtauGaris(item.nis),
    namaWali: teksAtauGaris(item.namaWaliMurid),
    kalimatTunggakan: `Total tunggakan administrasi per tanggal ${tanggalTunggakan} sebesar ${nominal}`,
    alasan: alasanSurat(item),
    cicilan: cicilanSurat(item),
    target: targetSurat(item),
    tahunPelajaran: tahunPelajaranDariTanggal(tanggalAcuan),
    tanggalSurat: formatTanggalIndonesia(diputuskan, false),
  }
}
