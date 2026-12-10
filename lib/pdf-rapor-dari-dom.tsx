'use client'

import { createRoot } from 'react-dom/client'
import html2canvas from 'html2canvas'
import { GAYA_CETAK_RAPOR_TAHFIDZ, LembarRaporTahfidz } from '@/components/cetak-rapor-tahfidz'
import {
  gayaLebarKolomTabelRaporHqCss,
  UKURAN_KERTAS_RAPOR_HQ_MM,
  type DataCetakRaporTahfidz,
} from '@/lib/cetak-rapor-tahfidz'
import { bersihkanStylesheetKlon, persiapkanKlonUntukHtml2Canvas } from '@/lib/sanitasi-warna-canvas'

const { lebar: F4_W, tinggi: F4_H } = UKURAN_KERTAS_RAPOR_HQ_MM

/** Resolusi & JPEG: cukup tajam untuk teks/Arab F4, jauh lebih ringan dari PNG @ scale 2. */
const SCALE_KANVAS_PDF_RAPOR_HQ = 1.75
const KUALITAS_JPEG_PDF_RAPOR_HQ = 0.82

function kanvasKeJpegDataUrl(canvas: HTMLCanvasElement) {
  return canvas.toDataURL('image/jpeg', KUALITAS_JPEG_PDF_RAPOR_HQ)
}

const GAYA_EKSPOR_PDF = `
${GAYA_CETAK_RAPOR_TAHFIDZ}
.kontainer-pdf-rapor-hq {
  position: fixed;
  left: -16000px;
  top: 0;
  z-index: -1;
  background: #fff;
  color: #000;
  width: ${F4_W}mm;
  font-family: "Times New Roman", Times, serif;
}
.kontainer-pdf-rapor-hq .lembar-rapor {
  width: ${F4_W}mm !important;
  max-width: ${F4_W}mm !important;
  min-height: 0 !important;
  box-shadow: none !important;
  margin-left: auto !important;
  margin-right: auto !important;
  box-sizing: border-box !important;
}
.kontainer-pdf-rapor-hq .lembar-rapor header,
.kontainer-pdf-rapor-hq .lembar-rapor header h1,
.kontainer-pdf-rapor-hq .lembar-rapor header p {
  text-align: center !important;
  width: 100% !important;
}
.kontainer-pdf-rapor-hq .catatan-layar { display: none !important; }
.kontainer-pdf-rapor-hq .catatan-cetak {
  display: block !important;
  white-space: pre-wrap;
  line-height: 1.15;
}
.kontainer-pdf-rapor-hq .lembar-rapor-satu-halaman {
  padding: 8mm 14mm 10mm 14mm !important;
  line-height: 1.15 !important;
}
.kontainer-pdf-rapor-hq .lembar-rapor-dua-halaman {
  padding: 14mm 14mm 12mm 14mm !important;
}
.kontainer-pdf-rapor-hq .lembar-rapor-satu-halaman .jarak-surah-catatan { margin-top: 6mm !important; }
.kontainer-pdf-rapor-hq .lembar-rapor-satu-halaman .jarak-catatan-ttd { margin-top: 12mm !important; }
.kontainer-pdf-rapor-hq .lembar-rapor-satu-halaman .ttd-rapor .ruang { height: 14mm !important; }
.kontainer-pdf-rapor-hq .tabel-nilai th,
.kontainer-pdf-rapor-hq .tabel-nilai td,
.kontainer-pdf-rapor-hq .tabel-catatan th,
.kontainer-pdf-rapor-hq .tabel-catatan td {
  display: table-cell !important;
  vertical-align: middle !important;
  height: auto !important;
  max-height: none !important;
  min-height: 0 !important;
  box-sizing: border-box !important;
}
.kontainer-pdf-rapor-hq .tabel-nilai th,
.kontainer-pdf-rapor-hq .tabel-nilai td {
  line-height: 1.2 !important;
  padding-top: 4px !important;
  padding-bottom: 4px !important;
}
.kontainer-pdf-rapor-hq .tabel-catatan th,
.kontainer-pdf-rapor-hq .tabel-catatan td {
  line-height: 1.25 !important;
  padding-top: 5px !important;
  padding-bottom: 5px !important;
}
.kontainer-pdf-rapor-hq .tabel-nilai .banner-biru,
.kontainer-pdf-rapor-hq .tabel-nilai .kotak-merah,
.kontainer-pdf-rapor-hq .tabel-nilai .kotak-hijau {
  vertical-align: middle !important;
  line-height: 1.2 !important;
  text-align: center !important;
  direction: ltr !important;
}
.kontainer-pdf-rapor-hq .tabel-nilai td.nama-arab {
  vertical-align: middle !important;
  text-align: right !important;
  direction: rtl !important;
  line-height: 1.15 !important;
}
.kontainer-pdf-rapor-hq .penutup-halaman-baru { padding-top: 25.4mm !important; }
.kontainer-pdf-rapor-hq .tabel-nilai { table-layout: fixed !important; width: 100% !important; }
  ${gayaLebarKolomTabelRaporHqCss('.kontainer-pdf-rapor-hq .tabel-nilai')}
.kontainer-pdf-rapor-hq .kotak-hijau {
  font-size: 12pt;
  line-height: 1.15;
  word-break: keep-all;
  text-align: center;
}
.kontainer-pdf-rapor-hq .nama-arab {
  font-family: var(--font-amiri), "Amiri", "Times New Roman", serif;
  font-size: 12pt;
  line-height: 1.15;
}
.kontainer-pdf-rapor-hq .ttd-rapor { font-size: 12pt; line-height: 1.35; }
.kontainer-pdf-rapor-hq .ttd-rapor td { padding-bottom: 2mm; text-align: center; }
.kontainer-pdf-rapor-hq .blok-tanda-tangan { break-inside: avoid; }
`

function tungguFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

export async function pdfRaporHqDariDom(data: DataCetakRaporTahfidz): Promise<Blob> {
  const style = document.createElement('style')
  style.setAttribute('data-pdf-rapor', '1')
  style.textContent = GAYA_EKSPOR_PDF

  const wrap = document.createElement('div')
  wrap.className = 'kontainer-pdf-rapor-hq'
  wrap.style.width = `${F4_W}mm`
  wrap.style.maxWidth = `${F4_W}mm`
  const mount = document.createElement('div')
  wrap.appendChild(mount)

  document.head.appendChild(style)
  document.body.appendChild(wrap)

  const root = createRoot(mount)
  try {
    root.render(<LembarRaporTahfidz data={data} />)
    await tungguFrame()
    if (document.fonts?.ready) await document.fonts.ready
    await new Promise((r) => window.setTimeout(r, 120))

    const article = wrap.querySelector('article.lembar-rapor')
    if (!article || !(article instanceof HTMLElement)) {
      throw new Error('Lembar rapor tidak dapat dirender untuk PDF.')
    }
    article.style.setProperty('background-color', '#ffffff')
    article.style.setProperty('color', '#000000')
    article.style.setProperty('width', `${F4_W}mm`)
    article.style.setProperty('max-width', `${F4_W}mm`)
    article.style.setProperty('margin-left', 'auto')
    article.style.setProperty('margin-right', 'auto')
    article.style.setProperty('box-sizing', 'border-box')

    const canvas = await html2canvas(article, {
      scale: SCALE_KANVAS_PDF_RAPOR_HQ,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      width: article.scrollWidth,
      height: article.scrollHeight,
      windowWidth: article.scrollWidth,
      windowHeight: article.scrollHeight,
      onclone: (dokumenKlon, klonArticle) => {
        if (klonArticle instanceof HTMLElement) {
          persiapkanKlonUntukHtml2Canvas(dokumenKlon, article, klonArticle)
        } else {
          bersihkanStylesheetKlon(dokumenKlon)
        }
      },
    })

    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [F4_W, F4_H], compress: true })
    const imgW = F4_W
    const imgH = (canvas.height / canvas.width) * imgW
    const imgData = kanvasKeJpegDataUrl(canvas)

    let offset = 0
    let halaman = 0
    while (offset < imgH - 0.2) {
      if (halaman > 0) pdf.addPage([F4_W, F4_H], 'portrait')
      pdf.addImage(imgData, 'JPEG', 0, -offset, imgW, imgH, undefined, 'MEDIUM')
      offset += F4_H
      halaman++
    }

    return pdf.output('blob')
  } finally {
    root.unmount()
    wrap.remove()
    style.remove()
  }
}