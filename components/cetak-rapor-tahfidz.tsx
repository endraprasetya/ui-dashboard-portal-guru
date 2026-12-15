'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Printer, Save } from 'lucide-react'
import { TombolKembaliCetak } from '@/components/tombol-kembali-cetak'
import { niyDariNamaPembimbing } from '@/lib/niy-pembimbing'
import {
  denganPenandatanganSesi,
  BATAS_SURAH_LAYOUT_PADAT,
  fetchCetakRaporTahfidz,
  gayaLebarKolomTabelRaporHqCss,
  penutupRaporHalamanBerikutnya,
  persenLebarKolomTabelRaporHq,
  raporHqCetakDuaHalaman,
  tinggiBarisTabelSurahPt,
  tempatTanggalPengesahanRaporHq,
  type DataCetakRaporTahfidz,
} from '@/lib/cetak-rapor-tahfidz'
import { formatTeksNisNisn } from '@/lib/identitas-siswa-cetak'
import { namaTampilPembimbingRapor, normalisasiGelarNama } from '@/lib/format-nama-gelar'
import { labelPengampuRaporHq } from '@/lib/label-pembimbing'
import { formatAngkaRapor, formatNilaiTarget, simpanCatatanNarasiRaporHq } from '@/lib/rapor-tahfidz-nilai'
import { bolehEditCatatanRaporHq, muatHakPemeriksaHq } from '@/lib/pemeriksa-hq'

export { BATAS_SURAH_LAYOUT_PADAT }

const PERSEN_KOLOM_TABEL_RAPOR = persenLebarKolomTabelRaporHq()

function garis(value: string, panjang = 22) {
  const teks = value.trim()
  return teks || '.'.repeat(panjang)
}

export function cetakLembarRapor() {
  const judul = document.title
  document.title = '\u00a0'
  const pulihkan = () => {
    document.title = judul
    window.removeEventListener('afterprint', pulihkan)
  }
  window.addEventListener('afterprint', pulihkan)
  window.print()
}

/** Cetak dari modal pratinjau: hanya lembar rapor yang naik ke kertas. */
export function cetakPratinjauRaporHq() {
  const pakaiSalinanCetak = Boolean(document.querySelector('.hanya-cetak-rapor'))
  if (pakaiSalinanCetak) {
    document.documentElement.classList.add('cetak-hanya-lembar')
    const pulihkan = () => {
      document.documentElement.classList.remove('cetak-hanya-lembar')
      window.removeEventListener('afterprint', pulihkan)
    }
    window.addEventListener('afterprint', pulihkan)
  }
  cetakLembarRapor()
}

export const GAYA_CETAK_RAPOR_TAHFIDZ = `
  @page { size: 215mm 330mm; margin: 0; }
  @page rapor-hq-satu { size: 215mm 330mm; margin: 15mm 14mm 12mm 14mm; }
  .lembar-rapor {
    font-family: "Times New Roman", Times, serif;
    color: #000;
    font-size: 12pt;
    line-height: 1.5;
  }
  .lembar-rapor table { width: 100%; border-collapse: collapse; }
  .lembar-rapor header { width: 100%; text-align: center; }
  .lembar-rapor header h1 { font-size: 14pt; font-weight: 700; line-height: 1.35; margin: 0; text-align: center; }
  .lembar-rapor header p { font-size: 13pt; font-weight: 700; line-height: 1.35; margin: 0; text-align: center; }
  .lembar-rapor .identitas { font-size: 12pt; line-height: 1.5; margin-top: 4mm; table-layout: fixed; width: 100%; }
  .lembar-rapor .identitas col.identitas-label-kiri { width: 11%; }
  .lembar-rapor .identitas col.identitas-nilai-kiri { width: 39%; }
  .lembar-rapor .identitas col.identitas-label-kanan { width: 17%; }
  .lembar-rapor .identitas col.identitas-nilai-kanan { width: 33%; }
  .lembar-rapor .identitas td { padding: 1px 4px; vertical-align: top; }
  .lembar-rapor .identitas td.identitas-label { white-space: nowrap; padding-right: 6px; }
  .lembar-rapor .identitas td.identitas-nilai { padding-left: 0; }
  .lembar-rapor .identitas td.identitas-label-kanan { padding-left: 10px; }
  .lembar-rapor .identitas td.nilai-nis { word-break: break-word; overflow-wrap: anywhere; }
  .lembar-rapor .tabel-nilai { font-size: 12pt; margin-top: 3mm; table-layout: fixed; width: 100%; }
  ${gayaLebarKolomTabelRaporHqCss()}
  .lembar-rapor .tabel-nilai .kotak-hijau { font-size: 12pt; line-height: 1.2; padding: 4px 2px; vertical-align: middle; }
  .lembar-rapor .tabel-nilai tbody td:nth-child(1),
  .lembar-rapor .tabel-nilai tbody td:nth-child(2),
  .lembar-rapor .tabel-nilai tbody td:nth-child(5),
  .lembar-rapor .tabel-nilai tbody td:nth-child(6),
  .lembar-rapor .tabel-nilai tbody td:nth-child(7),
  .lembar-rapor .tabel-nilai tbody td:nth-child(8),
  .lembar-rapor .tabel-nilai tbody td:nth-child(9) { text-align: center; }
  .lembar-rapor .tabel-nilai tbody td.nama-arab { text-align: right; direction: rtl; vertical-align: middle; line-height: 1.2; }
  .lembar-rapor .tabel-nilai tbody td.kotak-merah,
  .lembar-rapor .tabel-nilai tbody td.kotak-hijau { text-align: center !important; direction: ltr !important; }
  .lembar-rapor .tabel-nilai tbody tr:last-child td:first-child { text-align: center; font-size: 11pt; }
  .lembar-rapor .tabel-nilai th,
  .lembar-rapor .tabel-nilai td {
    border: 1px solid #000;
    display: table-cell;
    padding: 4px 3px;
    vertical-align: middle;
    height: auto;
    min-height: 0;
    max-height: none;
    box-sizing: border-box;
    line-height: 1.2;
    font-size: 12pt;
  }
  .lembar-rapor.lembar-rapor-baris-25 .tabel-nilai th,
  .lembar-rapor.lembar-rapor-baris-25 .tabel-nilai td {
    height: auto;
    min-height: 22pt;
    max-height: none;
    padding-top: 4px;
    padding-bottom: 4px;
    line-height: 1.2;
    vertical-align: middle;
  }
  .lembar-rapor .tabel-nilai thead th { background: #d9d9d9; font-weight: 700; text-align: center; }
  .lembar-rapor .tabel-catatan { font-size: 12pt; line-height: 1.25; }
  .lembar-rapor .tabel-catatan th,
  .lembar-rapor .tabel-catatan td {
    border: 1px solid #000;
    padding: 4px 6px;
    vertical-align: middle;
    line-height: 1.25;
    font-size: 12pt;
    min-height: 25pt;
    height: auto;
  }
  .lembar-rapor .tabel-catatan td { white-space: pre-wrap; }
  .lembar-rapor .tabel-catatan .catatan-cetak { line-height: 1.25; margin: 0; }
  .lembar-rapor .ttd-rapor { font-size: 12pt; line-height: 1.5; }
  .banner-biru { background: #1e40af !important; color: #fff !important; font-weight: 700; text-align: center; }
  .kotak-merah { background: #ef4444 !important; color: #fff !important; font-weight: 700; text-align: center; }
  .kotak-hijau { background: #22c55e !important; color: #000 !important; font-weight: 700; text-align: center; font-size: 12pt; line-height: 1.2; vertical-align: middle; }
  .nama-arab { font-family: var(--font-amiri), "Times New Roman", serif; font-size: 12pt; line-height: 1.5; }
  .ttd-rapor td { border: none !important; text-align: center; vertical-align: top; width: 50%; padding: 0 4px; }
  .ttd-rapor .ruang { height: 18mm; }
  .blok-penutup-rapor {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .blok-tanda-tangan { break-inside: avoid; page-break-inside: avoid; }
  .jarak-surah-catatan { margin-top: 8mm !important; }
  .jarak-catatan-ttd { margin-top: 18mm !important; padding-top: 0; }
  .lembar-rapor-satu-halaman { page: rapor-hq-satu; line-height: 1.15; }
  .lembar-rapor-satu-halaman .identitas,
  .lembar-rapor-satu-halaman .ttd-rapor,
  .lembar-rapor-satu-halaman .nama-arab,
  .lembar-rapor-satu-halaman .catatan-layar { line-height: 1.15; }
  .lembar-rapor-satu-halaman .tabel-nilai th,
  .lembar-rapor-satu-halaman .tabel-nilai td { line-height: 1.2; vertical-align: middle; }
  .lembar-rapor-satu-halaman .tabel-catatan th,
  .lembar-rapor-satu-halaman .tabel-catatan td { line-height: 1.2; vertical-align: middle; }
  .lembar-rapor-satu-halaman .kotak-hijau { line-height: 1.2; vertical-align: middle; }
  .catatan-cetak { display: none; }
  .catatan-layar { display: block; width: 100%; line-height: 1.5; }
  .hanya-cetak-rapor { display: none !important; }

  @media print {
    html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
    .no-print { display: none !important; }
    .catatan-layar { display: none !important; }
    .catatan-cetak { display: block !important; white-space: pre-wrap; line-height: 1.5; }
    .lembar-rapor {
      box-shadow: none !important;
      margin: 0 auto !important;
      min-height: 0 !important;
      height: auto !important;
      max-width: none !important;
      padding: 14mm 16mm !important;
      font-size: 12pt !important;
      line-height: 1.5 !important;
      break-after: auto !important;
      page-break-after: auto !important;
      background: #fff !important;
    }
    .lembar-massal .lembar-rapor {
      break-after: page;
      page-break-after: always;
    }
    .lembar-massal .lembar-rapor:last-child {
      break-after: auto;
      page-break-after: auto;
    }
    .lembar-rapor .tabel-nilai tr {
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: auto;
      page-break-after: auto;
    }
    .lembar-rapor .tabel-nilai th,
    .lembar-rapor .tabel-nilai td {
      display: table-cell !important;
      height: auto !important;
      min-height: 0 !important;
      max-height: none !important;
      vertical-align: middle !important;
      padding-top: 4px !important;
      padding-bottom: 4px !important;
      line-height: 1.2 !important;
      font-size: 12pt !important;
    }
    .lembar-rapor-satu-halaman {
      padding: 8mm 14mm !important;
    }
    .lembar-rapor-satu-halaman .blok-penutup-rapor,
    .lembar-rapor-satu-halaman .blok-tanda-tangan,
    .lembar-rapor-satu-halaman .tabel-nilai,
    .lembar-rapor-satu-halaman .tabel-nilai tr {
      break-before: auto !important;
      page-break-before: auto !important;
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    .lembar-rapor.lembar-rapor-baris-25 .tabel-nilai th,
    .lembar-rapor.lembar-rapor-baris-25 .tabel-nilai td {
      height: auto !important;
      min-height: 22pt !important;
      max-height: none !important;
    }
    .lembar-rapor .tabel-catatan th,
    .lembar-rapor .tabel-catatan td {
      display: table-cell !important;
      font-size: 12pt !important;
      vertical-align: middle !important;
      padding-top: 5px !important;
      padding-bottom: 5px !important;
      line-height: 1.25 !important;
      height: auto !important;
      max-height: none !important;
      min-height: 0 !important;
    }
    .lembar-rapor .jarak-catatan-ttd {
      margin-top: 18mm !important;
      padding-top: 0 !important;
    }
    .blok-tanda-tangan {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .penutup-halaman-baru {
      break-before: page;
      page-break-before: always;
      break-inside: avoid;
      page-break-inside: avoid;
      padding-top: 25.4mm !important;
      margin-top: 0 !important;
      box-sizing: border-box;
    }
    .lembar-rapor-dua-halaman .tabel-nilai thead {
      display: table-header-group;
    }
    .lembar-rapor .ttd-rapor { font-size: 12pt !important; line-height: 1.5 !important; }
    .lembar-rapor .kotak-hijau { font-size: 12pt !important; line-height: 1.2 !important; vertical-align: middle !important; }
    .lembar-rapor-satu-halaman {
      padding: 0 !important;
      line-height: 1.15 !important;
    }
    .lembar-rapor-satu-halaman .identitas,
    .lembar-rapor-satu-halaman .ttd-rapor,
    .lembar-rapor-satu-halaman .nama-arab,
    .lembar-rapor-satu-halaman .catatan-cetak {
      line-height: 1.15 !important;
    }
    .lembar-rapor-satu-halaman .tabel-nilai th,
    .lembar-rapor-satu-halaman .tabel-nilai td {
      display: table-cell !important;
      line-height: 1.2 !important;
      vertical-align: middle !important;
      height: auto !important;
      max-height: none !important;
      padding-top: 4px !important;
      padding-bottom: 4px !important;
    }
    .lembar-rapor-satu-halaman .kotak-hijau {
      line-height: 1.2 !important;
      vertical-align: middle !important;
    }
    .lembar-rapor-satu-halaman .tabel-catatan th,
    .lembar-rapor-satu-halaman .tabel-catatan td {
      display: table-cell !important;
      line-height: 1.25 !important;
      vertical-align: middle !important;
      height: auto !important;
      max-height: none !important;
      min-height: 0 !important;
      padding-top: 5px !important;
      padding-bottom: 5px !important;
      padding-left: 5px !important;
      padding-right: 5px !important;
    }
    .lembar-rapor-satu-halaman .jarak-surah-catatan { margin-top: 6mm !important; }
    .lembar-rapor-satu-halaman .jarak-catatan-ttd { margin-top: 12mm !important; }
    .lembar-rapor-satu-halaman .ttd-rapor .ruang { height: 14mm !important; }
    .lembar-rapor-satu-halaman .blok-penutup-rapor,
    .lembar-rapor-satu-halaman .blok-tanda-tangan,
    .lembar-rapor-satu-halaman .tabel-nilai,
    .lembar-rapor-satu-halaman .tabel-nilai tr {
      break-before: auto !important;
      page-break-before: auto !important;
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html.cetak-hanya-lembar body > :not(.hanya-cetak-rapor) { display: none !important; }
    html.cetak-hanya-lembar .hanya-cetak-rapor {
      display: block !important;
      position: static !important;
      left: auto !important;
      top: auto !important;
      width: 215mm !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
    }
    html.cetak-hanya-lembar .hanya-cetak-rapor .lembar-rapor {
      position: relative !important;
      page-break-after: auto !important;
    }
  }
`

export function CetakRaporTahfidzHalaman({ idSiswa, asesmen }: { idSiswa: string; asesmen?: string }) {
  const [data, setData] = useState<DataCetakRaporTahfidz | null>(null)
  const [status, setStatus] = useState<'memuat' | 'siap' | 'kosong'>('memuat')
  const [siapKlien, setSiapKlien] = useState(false)

  useEffect(() => {
    setSiapKlien(true)
  }, [])

  useEffect(() => {
    if (!siapKlien) return
    let batal = false
    setStatus('memuat')
    fetchCetakRaporTahfidz(idSiswa, asesmen).then((hasil) => {
      if (batal) return
      setData(hasil ? denganPenandatanganSesi(hasil) : hasil)
      setStatus(hasil ? 'siap' : 'kosong')
    })
    return () => {
      batal = true
    }
  }, [idSiswa, asesmen, siapKlien])

  return (
    <div className="min-h-screen bg-slate-200 print:bg-white">
      <style>{GAYA_CETAK_RAPOR_TAHFIDZ}</style>

      <div className="print:hidden sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-300 bg-[#143d32] px-4 py-3 text-white">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-100">Pratinjau rapor tahfidz</p>
          <p className="text-sm font-extrabold">Kertas F4 · {asesmen || 'asesmen terbaru'}</p>
        </div>
        <div className="flex gap-2">
          <TombolKembaliCetak
            cadangan="/?view=tahfidz_rapor"
            className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-xs font-bold"
          />
          <button
            type="button"
            onClick={cetakPratinjauRaporHq}
            disabled={status !== 'siap'}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-900 disabled:opacity-50"
          >
            <Printer className="size-3.5" /> Cetak Rapor
          </button>
        </div>
      </div>

      {status === 'memuat' && <p className="print:hidden py-16 text-center text-sm text-slate-600">Memuat rapor tahfidz…</p>}

      {status === 'kosong' && (
        <div className="print:hidden mx-auto max-w-lg px-4 py-16 text-center">
          <p className="text-base font-extrabold text-slate-800">Data siswa tidak ditemukan</p>
          <p className="mt-2 text-sm text-slate-500">
            ID <span className="font-mono">{idSiswa}</span> tidak ada di data siswa.
          </p>
        </div>
      )}

      {status === 'siap' && data && <LembarRaporTahfidzTersunting data={data} onTersimpan={setData} cetakDariModal />}
    </div>
  )
}

type BidangCatatanRapor = 'capaianKompetensi' | 'capaianTarget' | 'motivasi'

export type SuntingCatatanRaporHq = {
  nilai: Record<BidangCatatanRapor, string>
  onUbah: (bidang: BidangCatatanRapor, nilai: string) => void
}

function bacaSesiRapor() {
  if (typeof window === 'undefined') return null
  try {
    const mentah = window.localStorage.getItem('user_session')
    return mentah ? (JSON.parse(mentah) as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function LembarRaporTahfidzTersunting({
  data,
  kelas,
  onTersimpan,
  salinanCetak = false,
  cetakDariModal = false,
}: {
  data: DataCetakRaporTahfidz
  kelas?: Array<string | null | undefined>
  onTersimpan?: (berikutnya: DataCetakRaporTahfidz) => void
  /** Salinan tersembunyi yang naik ke kertas saat cetak dari modal. */
  salinanCetak?: boolean
  cetakDariModal?: boolean
}) {
  const [catatan, setCatatan] = useState({
    capaianKompetensi: data.capaianKompetensi,
    capaianTarget: data.capaianTarget,
    motivasi: data.motivasi,
  })
  const [boleh, setBoleh] = useState(false)
  const [menyimpan, setMenyimpan] = useState(false)
  const [pesan, setPesan] = useState('')
  const [galat, setGalat] = useState('')
  const [portalSiap, setPortalSiap] = useState(false)

  useEffect(() => {
    setCatatan({
      capaianKompetensi: data.capaianKompetensi,
      capaianTarget: data.capaianTarget,
      motivasi: data.motivasi,
    })
  }, [data.siswa.idSiswa, data.asesmen, data.tahunAjaran, data.semester, data.capaianKompetensi, data.capaianTarget, data.motivasi])

  useEffect(() => {
    setPortalSiap(true)
  }, [])

  const kelasGabung = [data.siswa.kelas, data.siswa.kelasTampil, ...(kelas || [])].join('|')

  useEffect(() => {
    if (salinanCetak) return
    let batal = false
    const sesi = bacaSesiRapor() as Parameters<typeof bolehEditCatatanRaporHq>[0]
    const kelasCek = kelasGabung.split('|')
    muatHakPemeriksaHq(sesi).then((hasil) => {
      if (batal) return
      const dariTabel = (hasil.baris
        ? {
            ...sesi,
            ...hasil.baris,
            role: hasil.baris.role || sesi?.role,
            nama_lengkap: hasil.baris.nama_lengkap || sesi?.nama_lengkap,
          }
        : sesi) as Parameters<typeof bolehEditCatatanRaporHq>[0]
      setBoleh(bolehEditCatatanRaporHq(sesi, kelasCek) || bolehEditCatatanRaporHq(dariTabel, kelasCek))
    })
    return () => {
      batal = true
    }
  }, [kelasGabung, salinanCetak])

  const ubah = (bidang: BidangCatatanRapor, nilai: string) => {
    setPesan('')
    setGalat('')
    setCatatan((sekarang) => ({ ...sekarang, [bidang]: nilai }))
  }

  const simpan = async () => {
    setMenyimpan(true)
    setPesan('')
    setGalat('')
    const hasil = await simpanCatatanNarasiRaporHq({
      idSiswa: data.siswa.idSiswa,
      jenisAsesmen: data.asesmen,
      tahunAjaran: data.tahunAjaran,
      semester: data.semester,
      ...catatan,
    })
    setMenyimpan(false)
    if (hasil.error) {
      setGalat(hasil.error)
      return
    }
    const berikutnya = { ...data, ...catatan }
    onTersimpan?.(berikutnya)
    setPesan('Catatan rapor tersimpan. Pratinjau dan cetak sudah memakai teks ini.')
  }

  const lembar = <LembarRaporTahfidz data={{ ...data, ...catatan }} sunting={boleh && !salinanCetak ? { nilai: catatan, onUbah: ubah } : undefined} />
  const salinanPortalCetak = !cetakDariModal && portalSiap && typeof document !== 'undefined'

  return (
    <>
      {boleh && !salinanCetak ? (
        <div className="no-print mx-auto mb-3 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="text-xs font-semibold text-amber-950">
            Tiga kolom catatan di lembar rapor bisa diubah langsung, lalu disimpan ke data rapor HQ.
          </p>
          <button
            type="button"
            onClick={() => void simpan()}
            disabled={menyimpan}
            className="inline-flex items-center gap-1 rounded-lg bg-[#143d32] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Save className="size-3.5" /> {menyimpan ? 'Menyimpan...' : 'Simpan Catatan'}
          </button>
          {pesan ? <p className="w-full text-xs font-semibold text-emerald-800">{pesan}</p> : null}
          {galat ? <p className="w-full text-xs font-semibold text-red-700">{galat}</p> : null}
        </div>
      ) : null}
      <div className={salinanPortalCetak ? 'no-print' : undefined}>{lembar}</div>
      {salinanPortalCetak
        ? createPortal(
            <div className="hanya-cetak-rapor" aria-hidden="true">
              <LembarRaporTahfidz data={{ ...data, ...catatan }} />
            </div>,
            document.body,
          )
        : null}
    </>
  )
}

export function LembarRaporTahfidz({ data, sunting }: { data: DataCetakRaporTahfidz; sunting?: SuntingCatatanRaporHq }) {
  const { siswa } = data
  const surahCount = data.detail.length
  const narasiPenutup = {
    capaianKompetensi: data.capaianKompetensi,
    capaianTarget: data.capaianTarget,
    motivasi: data.motivasi,
  }
  const kelasKunci = siswa.kelas || siswa.kelasTampil
  const tinggiBarisPt = tinggiBarisTabelSurahPt(surahCount, narasiPenutup)
  const pindahHalaman = penutupRaporHalamanBerikutnya(kelasKunci, surahCount, narasiPenutup)
  const duaHalaman = raporHqCetakDuaHalaman(kelasKunci, surahCount, narasiPenutup)
  const satuHalaman = surahCount <= BATAS_SURAH_LAYOUT_PADAT
  const namaPembimbing = namaTampilPembimbingRapor(siswa.pembimbing)
  const namaKepsek = normalisasiGelarNama(data.kepsek.nama)
  const niyPembimbing = niyDariNamaPembimbing(namaPembimbing || siswa.pembimbing)
  const namaSekolah = siswa.unit
    ? `SD ISLAM TERPADU AL MADINAH ${siswa.unit.toUpperCase()}`
    : 'SD ISLAM TERPADU AL MADINAH'
  const nisNisn = formatTeksNisNisn(siswa.nis, siswa.nisn)
  const tempatTanggal = tempatTanggalPengesahanRaporHq(data.lokasi)
  const labelPengampu = labelPengampuRaporHq(siswa.labelPembimbing, siswa.pembimbing)

  return (
    <article
      className={`lembar-rapor${duaHalaman ? ' lembar-rapor-dua-halaman lembar-rapor-baris-25' : ''}${satuHalaman ? ' lembar-rapor-satu-halaman' : ''} mx-auto min-h-[330mm] max-w-[215mm] bg-white px-6 py-4 text-[12pt] ${satuHalaman ? 'leading-[1.15]' : 'leading-[1.5]'} shadow-xl print:min-h-0 print:max-w-none print:px-0 print:py-0 print:shadow-none`}
      style={{
        fontFamily: '"Times New Roman", Times, serif',
        ['--tinggi-baris-surah' as string]: `${tinggiBarisPt}pt`,
      }}
    >
      <header className="text-center">
        <h1 className="font-bold tracking-wide">RAPOR TAHFIZHUL QUR&apos;AN</h1>
        <p className="font-bold">{data.judulAsesmen}</p>
        <p className="font-bold">{namaSekolah}</p>
        <p className="font-bold">{data.judulTahunAjaran}</p>
      </header>

      <table className="identitas">
        <colgroup>
          <col className="identitas-label-kiri" />
          <col className="identitas-nilai-kiri" />
          <col className="identitas-label-kanan" />
          <col className="identitas-nilai-kanan" />
        </colgroup>
        <tbody>
          <tr>
            <td className="identitas-label">Nama</td>
            <td className="identitas-nilai">: {siswa.nama || '-'}</td>
            <td className="identitas-label identitas-label-kanan whitespace-nowrap">No. Absen</td>
            <td className="identitas-nilai whitespace-nowrap">: {siswa.noAbsen || '-'}</td>
          </tr>
          <tr>
            <td className="identitas-label">Kelas</td>
            <td className="identitas-nilai">: {siswa.kelasTampil || siswa.kelas || '-'}</td>
            <td className="identitas-label identitas-label-kanan whitespace-nowrap">NIS/NISN</td>
            <td className="identitas-nilai nilai-nis">: {nisNisn}</td>
          </tr>
        </tbody>
      </table>

      <table className="tabel-nilai">
        <colgroup>
          {PERSEN_KOLOM_TABEL_RAPOR.map((lebar, indeks) => (
            <col key={indeks} style={{ width: lebar }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2}>Juz</th>
            <th rowSpan={2}>No. Surat</th>
            <th rowSpan={2}>Nama Surat</th>
            <th rowSpan={2}>السورة</th>
            <th colSpan={2}>Kelancaran</th>
            <th rowSpan={2}>Tajwid</th>
            <th rowSpan={2}>Adab</th>
            <th rowSpan={2} className="kolom-na">
              NA
            </th>
          </tr>
          <tr>
            <th>Kesalahan</th>
            <th>Nilai</th>
          </tr>
        </thead>
        <tbody>
          {data.detail.length === 0 ? (
            <tr>
              <td colSpan={9} className="py-3 text-center">
                Nilai ujian belum diisi.
              </td>
            </tr>
          ) : (
            data.detail.map((row) => (
              <tr key={`${row.nomorSurat}-${row.namaSurat}`}>
                <td className="text-center">{row.juz || '-'}</td>
                <td className="text-center">{row.nomorSurat || '-'}</td>
                <td>
                  {row.namaSurat}
                  {row.rentangAyat ? ` (${row.rentangAyat})` : ''}
                </td>
                <td className="nama-arab text-right" dir="rtl">
                  {row.namaArab || '-'}
                </td>
                <td className="text-center">{row.kesalahanKelancaran}</td>
                <td className="text-center">{formatAngkaRapor(row.nilaiKelancaran)}</td>
                <td className="text-center">{formatAngkaRapor(row.nilaiTajwid)}</td>
                <td className="text-center">{formatAngkaRapor(row.nilaiAdab)}</td>
                <td className="text-center font-bold">{formatAngkaRapor(row.nilaiSurat)}</td>
              </tr>
            ))
          )}
          <tr>
            <td colSpan={3} className="banner-biru">
              NILAI RATA-RATA :
            </td>
            <td className="kotak-merah">{formatAngkaRapor(data.nilaiRataRata)}</td>
            <td colSpan={3} className="banner-biru">
              NILAI TARGET :
            </td>
            <td colSpan={2} className="kotak-merah min-w-0">
              {formatNilaiTarget(data.nilaiTarget)}
            </td>
          </tr>
          <tr>
            <td colSpan={7} className="text-center font-bold text-[11pt] sm:text-[12pt]">
              NILAI RAPOR : ((2 x Nilai Rata-Rata) + Nilai Target) / 3
            </td>
            <td colSpan={2} className="kotak-hijau min-w-0 text-[12pt]">
              {formatNilaiTarget(data.nilaiRapor)}
            </td>
          </tr>
        </tbody>
      </table>

      <div className={`blok-penutup-rapor${pindahHalaman ? ' penutup-halaman-baru' : ''}`}>
      <table className="tabel-catatan jarak-surah-catatan">
        <tbody>
          {(
            [
              ['capaianKompetensi', 'Catatan Kompetensi HQ :', data.capaianKompetensi],
              ['capaianTarget', 'Capaian Target Hafalan :', data.capaianTarget],
              ['motivasi', 'Motivasi :', data.motivasi],
            ] as const
          ).map(([bidang, label, isi]) => (
            <tr key={bidang}>
              <th className={`${bidang === 'capaianKompetensi' ? 'w-[210px] ' : ''}bg-[#d9d9d9] text-left font-normal`}>{label}</th>
              <td>
                {sunting ? (
                  <>
                    <textarea
                      className="catatan-layar no-print min-h-[2.6rem] w-full resize-y border-0 bg-transparent p-0 font-[inherit] text-[inherit] leading-[1.5] outline-none focus:bg-amber-50"
                      rows={2}
                      value={sunting.nilai[bidang]}
                      aria-label={label.replace(/\s*:$/, '')}
                      onChange={(event) => sunting.onUbah(bidang, event.target.value)}
                    />
                    <span className="catatan-cetak">{sunting.nilai[bidang].trim() || '-'}</span>
                  </>
                ) : (
                  isi || '-'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="blok-tanda-tangan jarak-catatan-ttd">
      <table className="ttd-rapor">
        <tbody>
          <tr>
            <td>Mengetahui,</td>
            <td>{tempatTanggal}</td>
          </tr>
          <tr>
            <td>Kepala Sekolah</td>
            <td>{labelPengampu}</td>
          </tr>
          <tr>
            <td className="ruang" />
            <td className="ruang" />
          </tr>
          <tr>
            <td>
              <span className="font-bold underline">{garis(namaKepsek || data.kepsek.nama)}</span>
              {data.kepsek.niy ? (
                <>
                  <br />
                  NIY. {data.kepsek.niy}
                </>
              ) : null}
            </td>
            <td>
              <span className="font-bold underline">{garis(namaPembimbing || siswa.pembimbing)}</span>
              {niyPembimbing ? (
                <>
                  <br />
                  NIY. {niyPembimbing}
                </>
              ) : null}
            </td>
          </tr>
        </tbody>
      </table>
      </div>
      </div>
    </article>
  )
}
