/** html2canvas tidak mem-parse lab()/oklch(); salin warna terhitung browser ke rgb/hex. */

const PROPERTI_WARNA = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'column-rule-color',
  'caret-color',
  'fill',
  'stroke',
] as const

const PROPERTI_LAIN = ['background-image', 'box-shadow', 'text-shadow', 'border', 'outline'] as const

const PROPERTI_TATA_LETAK = [
  'text-align',
  'vertical-align',
  'width',
  'min-width',
  'max-width',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'line-height',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'direction',
  'unicode-bidi',
  'table-layout',
] as const

function mengandungWarnaModernCss(nilai: string) {
  return /(^|[\s(,])lab\(|(^|[\s(,])oklch\(|(^|[\s(,])lch\(/i.test(nilai)
}

function terapkanGayaTerhitung(asal: HTMLElement, klon: HTMLElement) {
  const s = getComputedStyle(asal)
  for (const prop of PROPERTI_WARNA) {
    const nilai = s.getPropertyValue(prop)
    if (nilai && !mengandungWarnaModernCss(nilai)) klon.style.setProperty(prop, nilai)
  }
  for (const prop of PROPERTI_LAIN) {
    const nilai = s.getPropertyValue(prop)
    if (!nilai || nilai === 'none' || mengandungWarnaModernCss(nilai)) continue
    klon.style.setProperty(prop, nilai)
  }
  for (const prop of PROPERTI_TATA_LETAK) {
    const nilai = s.getPropertyValue(prop)
    if (!nilai) continue
    if ((prop === 'width' || prop === 'min-width' || prop === 'max-width') && nilai.endsWith('px')) {
      klon.style.setProperty(prop, nilai)
      continue
    }
    if (prop !== 'width' && prop !== 'min-width' && prop !== 'max-width') {
      klon.style.setProperty(prop, nilai)
    }
  }
}

export function salinWarnaRgbKeKlon(asal: Element, klon: Element) {
  if (!(asal instanceof HTMLElement) || !(klon instanceof HTMLElement)) return
  terapkanGayaTerhitung(asal, klon)
  const jumlah = Math.min(asal.children.length, klon.children.length)
  for (let i = 0; i < jumlah; i++) {
    salinWarnaRgbKeKlon(asal.children[i], klon.children[i])
  }
}

/** Buang stylesheet global (Tailwind lab/oklch) dari dokumen klon html2canvas. */
export function bersihkanStylesheetKlon(dokumen: Document) {
  dokumen.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    if (node.getAttribute('data-pdf-rapor') === '1') return
    node.remove()
  })
  const akar = dokumen.documentElement
  if (akar instanceof HTMLElement) {
    akar.style.setProperty('color-scheme', 'light')
    akar.style.setProperty('background-color', '#ffffff')
    akar.style.setProperty('color', '#000000')
  }
  if (dokumen.body instanceof HTMLElement) {
    dokumen.body.style.setProperty('background-color', '#ffffff')
    dokumen.body.style.setProperty('color', '#000000')
  }
  try {
    dokumen.adoptedStyleSheets = []
  } catch {
    /* abaikan */
  }
}

export function persiapkanKlonUntukHtml2Canvas(
  dokumenKlon: Document,
  asal: HTMLElement,
  klon: HTMLElement,
) {
  bersihkanStylesheetKlon(dokumenKlon)
  klon.style.setProperty('background-color', '#ffffff')
  klon.style.setProperty('box-sizing', 'border-box')
  const header = klon.querySelector('header')
  if (header instanceof HTMLElement) {
    header.style.setProperty('text-align', 'center')
    header.style.setProperty('width', '100%')
  }
  salinWarnaRgbKeKlon(asal, klon)
  ratakanVertikalSelTabel(klon)
}

/**
 * html2canvas menggambar baseline terlalu rendah di dalam sel.
 * Geser isi pada klon saja (bukan pratinjau layar) supaya glyf jatuh di tengah sel.
 */
function bungkusIsiSelUntukKanvas(sel: HTMLElement, catatan: boolean, arab = false) {
  if (sel.querySelector(':scope > .isi-sel-rapor')) return
  const bungkus = sel.ownerDocument.createElement('span')
  bungkus.className = 'isi-sel-rapor'
  bungkus.style.position = 'relative'
  bungkus.style.top = arab ? '-0.52em' : '-0.44em'
  bungkus.style.display = 'inline-block'
  bungkus.style.maxWidth = '100%'
  bungkus.style.lineHeight = arab ? '1.15' : catatan ? '1.25' : '1.2'
  bungkus.style.verticalAlign = 'middle'
  if (catatan) {
    bungkus.style.whiteSpace = 'pre-wrap'
    bungkus.style.width = '100%'
  }
  while (sel.firstChild) bungkus.appendChild(sel.firstChild)
  sel.appendChild(bungkus)
}

/** html2canvas mengabaikan vertical-align pada sel; padding simetris + geser isi klon. */
export function ratakanVertikalSelTabel(akar: ParentNode) {
  akar.querySelectorAll('.tabel-nilai th, .tabel-nilai td, .tabel-catatan th, .tabel-catatan td').forEach((node) => {
    if (!(node instanceof HTMLElement)) return
    const catatan = Boolean(node.closest('.tabel-catatan'))
    node.style.setProperty('display', 'table-cell')
    node.style.setProperty('vertical-align', 'middle')
    node.style.setProperty('line-height', catatan ? '1.25' : '1.2')
    node.style.setProperty('height', 'auto')
    node.style.setProperty('max-height', 'none')
    node.style.setProperty('min-height', '0')
    node.style.setProperty('padding-top', catatan ? '5px' : '4px')
    node.style.setProperty('padding-bottom', catatan ? '5px' : '4px')
    node.style.setProperty('box-sizing', 'border-box')
    const arab = node.classList.contains('nama-arab')
    if (arab) {
      node.style.setProperty('text-align', 'right')
      node.style.setProperty('direction', 'rtl')
    }
    const ringkasan =
      node.classList.contains('kotak-merah') ||
      node.classList.contains('kotak-hijau') ||
      node.classList.contains('banner-biru')
    if (ringkasan) {
      node.style.setProperty('text-align', 'center')
      node.style.setProperty('direction', 'ltr')
    }
    bungkusIsiSelUntukKanvas(node, catatan, arab)
  })
}