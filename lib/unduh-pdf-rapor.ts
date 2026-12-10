import {
  marginAtasLanjutanCetakMm,
  penutupRaporHalamanBerikutnya,
  JARAK_CATATAN_TTD_MM,
  raporHqCetakDuaHalaman,
  tempatTanggalPengesahanRaporHq,
  tinggiBarisTabelSurahMm,
  LEBAR_KOLOM_TABEL_RAPOR_HQ_MM,
  UKURAN_KERTAS_RAPOR_HQ_MM,
  type DataCetakRaporTahfidz,
} from '@/lib/cetak-rapor-tahfidz'
import { namaTampilPembimbingRapor, normalisasiGelarNama } from '@/lib/format-nama-gelar'
import { formatTeksNisNisn } from '@/lib/identitas-siswa-cetak'
import { labelPengampuRaporHq } from '@/lib/label-pembimbing'
import { niyDariNamaPembimbing } from '@/lib/niy-pembimbing'
import { formatAngkaRapor, formatNilaiTarget } from '@/lib/rapor-tahfidz-nilai'

export function namaBerkasRaporTahfidz(nama: string, asesmen: string) {
  const aman = String(nama || 'Siswa')
    .normalize('NFKD')
    .replace(/[^\w\s.-]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
  const as = String(asesmen || 'Rapor')
    .replace(/[^\w\s.-]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
  return `Rapor_Tahfidz_${aman || 'Siswa'}_${as || 'Rapor'}.pdf`
}

function angka(n: number | null | undefined) {
  return formatAngkaRapor(n)
}

function bungkus(teks: string, lebar: number) {
  const kata = String(teks || '-').split(/\s+/)
  const baris: string[] = []
  let sekarang = ''
  for (const k of kata) {
    const gabung = sekarang ? `${sekarang} ${k}` : k
    if (gabung.length > lebar) {
      if (sekarang) baris.push(sekarang)
      sekarang = k
    } else {
      sekarang = gabung
    }
  }
  if (sekarang) baris.push(sekarang)
  return baris.length ? baris : ['-']
}

const F4 = [UKURAN_KERTAS_RAPOR_HQ_MM.lebar, UKURAN_KERTAS_RAPOR_HQ_MM.tinggi] as [number, number]
const TENGAH_F4 = UKURAN_KERTAS_RAPOR_HQ_MM.lebar / 2

export async function buatPdfRaporTahfidz(data: DataCetakRaporTahfidz): Promise<Blob> {
  if (typeof window !== 'undefined') {
    const { pdfRaporHqDariDom } = await import('@/lib/pdf-rapor-dari-dom')
    return pdfRaporHqDariDom(data)
  }
  return buatPdfRaporTahfidzProgram(data)
}

async function buatPdfRaporTahfidzProgram(data: DataCetakRaporTahfidz): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: F4 })
  const { siswa } = data
  const namaSekolah = siswa.unit
    ? `SD ISLAM TERPADU AL MADINAH ${siswa.unit.toUpperCase()}`
    : 'SD ISLAM TERPADU AL MADINAH'
  const nisNisn = formatTeksNisNisn(siswa.nis, siswa.nisn, '/')

  pdf.setFont('times', 'bold')
  pdf.setFontSize(14)
  const tengah = (teks: string, y: number) => pdf.text(teks, TENGAH_F4, y, { align: 'center' })
  tengah('RAPOR TAHFIZHUL QUR\'AN', 18)
  tengah(data.judulAsesmen || data.asesmen || '-', 25)
  tengah(namaSekolah, 32)
  tengah(data.judulTahunAjaran || '-', 39)

  pdf.setFont('times', 'normal')
  pdf.setFontSize(12)
  pdf.text(`Nama : ${siswa.nama || '-'}`, 14, 50)
  pdf.text(`No. Absen : ${siswa.noAbsen || '-'}`, 120, 50)
  pdf.text(`Kelas : ${siswa.kelasTampil || siswa.kelas || '-'}`, 14, 56)
  pdf.text(`NIS/NISN : ${nisNisn}`, 120, 56)

  const narasiPenutup = {
    capaianKompetensi: data.capaianKompetensi,
    capaianTarget: data.capaianTarget,
    motivasi: data.motivasi,
  }
  const kelasKunci = siswa.kelas || siswa.kelasTampil
  const duaHalaman = raporHqCetakDuaHalaman(kelasKunci, data.detail.length, narasiPenutup)
  const tinggiBarisNilai = tinggiBarisTabelSurahMm(data.detail.length, narasiPenutup)
  const fontBaris = 12
  const kiri = 14
  const kanan = UKURAN_KERTAS_RAPOR_HQ_MM.lebar - 14
  const batasBawah = UKURAN_KERTAS_RAPOR_HQ_MM.tinggi - 14
  const yLanjutTabel = marginAtasLanjutanCetakMm(false)
  const col = [...LEBAR_KOLOM_TABEL_RAPOR_HQ_MM]
  const headers1 = ['Juz', 'No.', 'Nama Surat', 'Surah', 'Kesalahan', 'Nilai', 'Tajwid', 'Adab', 'NA']
  let y = 64

  const xCol = (i: number) => col.slice(0, i).reduce((a, b) => a + b, kiri)
  pdf.setFillColor(217, 217, 217)
  pdf.rect(kiri, y, kanan - kiri, 8, 'F')
  pdf.setFont('times', 'bold')
  pdf.setFontSize(12)
  headers1.forEach((h, i) => {
    pdf.text(h, xCol(i) + 1, y + 5.2)
  })
  y += 8

  pdf.setFont('times', 'normal')
  pdf.setFontSize(fontBaris)
  const baris = data.detail.length ? data.detail : [{
    juz: '-',
    nomorSurat: '-',
    namaSurat: 'Nilai ujian belum diisi.',
    namaArab: '',
    rentangAyat: '',
    kesalahanKelancaran: 0,
    nilaiKelancaran: 0,
    nilaiTajwid: 0,
    nilaiAdab: 0,
    nilaiSurat: null as number | null,
  }]

  const wajibSatuHalaman = !duaHalaman
  for (const row of baris) {
    if (!wajibSatuHalaman && y + tinggiBarisNilai > batasBawah) {
      pdf.addPage(F4, 'portrait')
      y = yLanjutTabel
    }
    const nama = row.rentangAyat ? `${row.namaSurat} (${row.rentangAyat})` : row.namaSurat
    const tinggi = tinggiBarisNilai
    pdf.rect(kiri, y, kanan - kiri, tinggi)
    for (let i = 1; i < col.length; i++) {
      pdf.line(xCol(i), y, xCol(i), y + tinggi)
    }
    const isi = [
      row.juz || '-',
      row.nomorSurat || '-',
      nama,
      row.namaArab || '-',
      String(row.kesalahanKelancaran ?? '-'),
      angka(row.nilaiKelancaran),
      angka(row.nilaiTajwid),
      angka(row.nilaiAdab),
      angka(row.nilaiSurat),
    ]
    isi.forEach((teks, i) => {
      const potong = teks.length > 22 ? `${teks.slice(0, 20)}…` : teks
      pdf.text(potong, xCol(i) + 1, y + 4)
    })
    y += tinggi
  }

  pdf.setFont('times', 'bold')
  pdf.setFillColor(30, 64, 175)
  pdf.setTextColor(255, 255, 255)
  pdf.rect(kiri, y, 80, 8, 'F')
  pdf.text('NILAI RATA-RATA', kiri + 4, y + 5.4)
  pdf.setFillColor(239, 68, 68)
  pdf.rect(kiri + 80, y, 22, 8, 'F')
  pdf.text(angka(data.nilaiRataRata), kiri + 91, y + 5.4, { align: 'center' })
  pdf.setFillColor(30, 64, 175)
  pdf.rect(kiri + 102, y, 58, 8, 'F')
  pdf.text('NILAI TARGET', kiri + 106, y + 5.4)
  pdf.setFillColor(239, 68, 68)
  pdf.rect(kiri + 160, y, 22, 8, 'F')
  pdf.text(formatNilaiTarget(data.nilaiTarget), kiri + 171, y + 5.4, { align: 'center' })
  y += 8

  pdf.setFillColor(255, 255, 255)
  pdf.setTextColor(0, 0, 0)
  pdf.rect(kiri, y, 138, 10)
  pdf.text('NILAI RAPOR : ((2 x Nilai Rata-Rata) + Nilai Target) / 3', kiri + 4, y + 6.5)
  pdf.setFillColor(34, 197, 94)
  pdf.rect(kiri + 138, y, kanan - kiri - 138, 10, 'F')
  pdf.setFontSize(duaHalaman ? 14 : 12)
  pdf.text(formatNilaiTarget(data.nilaiRapor), kiri + 138 + (kanan - kiri - 138) / 2, y + 7, { align: 'center' })
  y += 10
  pdf.setFontSize(12)
  pdf.setFont('times', 'bold')
  pdf.setTextColor(0, 0, 0)
  const catatan = [
    ['Catatan Kompetensi HQ', data.capaianKompetensi],
    ['Capaian Target Hafalan', data.capaianTarget],
    ['Motivasi', data.motivasi],
  ]
  const tinggiCatatanBaris = duaHalaman ? 6.35 : 4.87
  const tinggiCatatanMin = Math.max(12, (25 / 72) * 25.4 * 0.85)
  const potonganCatatan = catatan.map(([judul, isi]) => {
    const barisTeks = bungkus(isi || '-', 62)
    const tinggi = Math.max(tinggiCatatanMin, 5 + barisTeks.length * tinggiCatatanBaris)
    return { judul, barisTeks, tinggi }
  })
  const jarakSurahCatatan = duaHalaman ? 12 : 4
  const jarakCatatanTtd = duaHalaman ? JARAK_CATATAN_TTD_MM : 8
  const tinggiTandaTangan = duaHalaman ? 46 : 40
  const tinggiPenutup =
    jarakSurahCatatan + potonganCatatan.reduce((jumlah, item) => jumlah + item.tinggi, 0) + jarakCatatanTtd + tinggiTandaTangan
  const pindahHalaman = penutupRaporHalamanBerikutnya(kelasKunci, data.detail.length, narasiPenutup)
  if (pindahHalaman) {
    pdf.addPage(F4, 'portrait')
    y = marginAtasLanjutanCetakMm(true)
  } else {
    y += jarakSurahCatatan
  }

  const marginHalaman2 = () => marginAtasLanjutanCetakMm(true)

  for (const item of potonganCatatan) {
    if (pindahHalaman && y + item.tinggi > batasBawah) {
      pdf.addPage(F4, 'portrait')
      y = marginHalaman2()
    }
    pdf.setFont('times', 'bold')
    pdf.rect(kiri, y, 52, item.tinggi)
    pdf.rect(kiri + 52, y, 130, item.tinggi)
    pdf.text(item.judul, kiri + 2, y + 6)
    pdf.setFont('times', 'normal')
    item.barisTeks.forEach((b, i) => pdf.text(b, kiri + 54, y + 6 + i * tinggiCatatanBaris))
    y += item.tinggi
  }

  if (pindahHalaman && y + jarakCatatanTtd + tinggiTandaTangan > batasBawah) {
    pdf.addPage(F4, 'portrait')
    y = marginHalaman2()
  } else {
    y += jarakCatatanTtd
  }
  pdf.setFont('times', 'normal')
  pdf.setFontSize(12)
  const xKiri = 55
  const xKanan = 155
  const namaKepsek = normalisasiGelarNama(data.kepsek.nama) || '........................'
  const namaPengampu = namaTampilPembimbingRapor(siswa.pembimbing) || '........................'
  const tempatTanggal = tempatTanggalPengesahanRaporHq(data.lokasi)
  const labelPembimbing = labelPengampuRaporHq(siswa.labelPembimbing, siswa.pembimbing)
  pdf.text('Mengetahui,', xKiri, y, { align: 'center' })
  pdf.text(tempatTanggal, xKanan, y, { align: 'center' })
  y += 5
  pdf.text('Kepala Sekolah', xKiri, y, { align: 'center' })
  pdf.text(labelPembimbing, xKanan, y, { align: 'center' })
  y += 5
  y += duaHalaman ? 18 : 14
  pdf.setFont('times', 'bold')
  pdf.setFontSize(11)
  const lebarNama = 78
  const barisKepsek = pdf.splitTextToSize(namaKepsek, lebarNama)
  const barisPengampu = pdf.splitTextToSize(namaPengampu, lebarNama)
  barisKepsek.forEach((baris, indeks) => pdf.text(baris, xKiri, y + indeks * 4.2, { align: 'center' }))
  barisPengampu.forEach((baris, indeks) => pdf.text(baris, xKanan, y + indeks * 4.2, { align: 'center' }))
  const barisTtd = Math.max(barisKepsek.length, barisPengampu.length)
  pdf.setFontSize(12)
  const niyPembimbing = niyDariNamaPembimbing(namaPengampu)
  const yNiy = y + barisTtd * 4.2 + 1
  if (data.kepsek.niy) {
    pdf.setFont('times', 'normal')
    pdf.text(`NIY. ${data.kepsek.niy}`, xKiri, yNiy, { align: 'center' })
  }
  if (niyPembimbing) {
    pdf.setFont('times', 'normal')
    pdf.text(`NIY. ${niyPembimbing}`, xKanan, yNiy, { align: 'center' })
  }

  return pdf.output('blob')
}

export function namaArsipRaporHq(input: { asesmen?: string; tahunAjaran?: string; kelas?: string; namaGuru?: string }) {
  const potong = (nilai: string) =>
    String(nilai || '')
      .normalize('NFKD')
      .replace(/[^\w\s-]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
  const asesmen = potong(input.asesmen || 'ASAS') || 'ASAS'
  const digit = String(input.tahunAjaran || '2026/2027').replace(/\D/g, '')
  const tahun =
    digit.length >= 8 ? `${digit.slice(2, 4)}${digit.slice(6, 8)}` : digit.slice(0, 4) || '2627'
  const kelas = potong(input.kelas || 'Kelas') || 'Kelas'
  const namaUtuh = String(input.namaGuru || 'Guru').split(',')[0]?.trim() || 'Guru'
  const guru = potong(namaUtuh) || 'Guru'
  return `rapor_hq_${asesmen}_${tahun}_${kelas}_${guru}.zip`
}

export async function unduhArsipPdfRapor(
  daftar: DataCetakRaporTahfidz[],
  namaZip: string,
  onProgres?: (index: number, nama: string) => void,
) {
  if (daftar.length === 0) throw new Error('Belum ada rapor yang dapat dikemas.')
  const { default: JSZip } = await import('jszip')
  const zip = new JSZip()
  const terpakai = new Set<string>()
  for (let i = 0; i < daftar.length; i++) {
    const data = daftar[i]
    onProgres?.(i + 1, data.siswa.nama)
    const blob = await buatPdfRaporTahfidz(data)
    let nama = namaBerkasRaporTahfidz(data.siswa.nama, data.asesmen || data.judulAsesmen)
    if (terpakai.has(nama)) nama = nama.replace(/\.pdf$/i, `_${i + 1}.pdf`)
    terpakai.add(nama)
    zip.file(nama, await blob.arrayBuffer())
  }
  const arsip = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  })
  unduhBlob(arsip, namaZip.endsWith('.zip') ? namaZip : `${namaZip}.zip`)
}

export function unduhBlob(blob: Blob, namaFile: string) {
  const url = URL.createObjectURL(blob)
  const tautan = document.createElement('a')
  tautan.href = url
  tautan.download = namaFile
  document.body.appendChild(tautan)
  tautan.click()
  tautan.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export async function unduhSemuaPdfRapor(daftar: DataCetakRaporTahfidz[], onProgres?: (index: number, nama: string) => void) {
  for (let i = 0; i < daftar.length; i++) {
    const data = daftar[i]
    onProgres?.(i + 1, data.siswa.nama)
    const blob = await buatPdfRaporTahfidz(data)
    unduhBlob(blob, namaBerkasRaporTahfidz(data.siswa.nama, data.asesmen || data.judulAsesmen))
    await new Promise((r) => window.setTimeout(r, 450))
  }
}
