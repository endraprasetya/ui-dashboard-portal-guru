'use client'

import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Download, Printer, Search } from 'lucide-react'
import { ModalKerangka } from '@/components/kepsek/modal-kerangka'
import {
  csvFollowUpPengajuan,
  namaBerkasCetakFollowUp,
  teksRingkasanFollowUp,
  tanggalDdMmYyyyJakarta,
  type BarisFollowUpPengajuanKegiatan,
} from '@/lib/kepsek-follow-up-pengajuan-kegiatan'

const GAYA_CETAK_FOLLOW_UP = `
@media print {
  html, body {
    background: #fff !important;
    margin: 0 !important;
    padding: 0 !important;
    height: auto !important;
    overflow: visible !important;
  }
  /* Hanya overlay yang di-portal ke <body> yang boleh tampil (anak #__next ikut hilang). */
  body > *:not(.overlay-follow-up-cetak) {
    display: none !important;
  }
  .overlay-follow-up-cetak {
    position: static !important;
    display: block !important;
    inset: auto !important;
    grid-template: none !important;
    place-items: unset !important;
    background: #fff !important;
    padding: 8mm !important;
    overflow: visible !important;
    max-height: none !important;
    height: auto !important;
    width: 100% !important;
    z-index: auto !important;
  }
  .follow-up-cetak-dialog {
    max-height: none !important;
    height: auto !important;
    overflow: visible !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    width: 100% !important;
    max-width: none !important;
  }
  .follow-up-cetak-isi {
    max-height: none !important;
    height: auto !important;
    overflow: visible !important;
    padding: 0 !important;
  }
  .follow-up-tabel-wrap {
    overflow: visible !important;
    max-height: none !important;
  }
  .no-print,
  .print\\:hidden {
    display: none !important;
  }
  .follow-up-tabel-cetak thead {
    display: table-header-group;
  }
  .follow-up-tabel-cetak tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .follow-up-tabel-cetak {
    width: 100%;
    font-size: 10pt;
  }
  .follow-up-judul-cetak {
    display: block !important;
  }
}
`

function rupiah(nilai: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(nilai)
}

function TabelFollowUp({
  judul,
  warna,
  daftar,
}: {
  judul: string
  warna: 'amber' | 'yellow'
  daftar: BarisFollowUpPengajuanKegiatan[]
}) {
  const latar = warna === 'amber' ? 'bg-amber-50 text-amber-950' : 'bg-yellow-50 text-yellow-950'
  return (
    <section aria-labelledby={judul}>
      <h3 className={`rounded-xl px-3 py-2 text-xs font-extrabold print:rounded-none print:border-b print:border-slate-300 print:bg-white print:py-3 print:text-sm ${latar}`}>
        {judul} ({daftar.length})
      </h3>
      {daftar.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">Tidak ada siswa pada kategori ini.</p>
      ) : (
        <div className="follow-up-tabel-wrap mt-2 overflow-x-auto rounded-xl border border-slate-200 print:mt-3 print:overflow-visible print:rounded-none print:border-0">
          <table className="follow-up-tabel-cetak min-w-[720px] w-full text-left text-[11px]">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 print:bg-white">
              <tr>
                <th className="px-2 py-2 font-bold">Nama</th>
                <th className="px-2 py-2 font-bold">NIS</th>
                <th className="px-2 py-2 font-bold">Kelas</th>
                <th className="px-2 py-2 font-bold">Tunggakan</th>
                <th className="px-2 py-2 font-bold">Status</th>
                <th className="px-2 py-2 font-bold">Wali / WA</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((baris) => (
                <tr key={`${baris.nis}-${baris.statusPengajuan}`} className="border-t border-slate-100 align-top">
                  <td className="px-2 py-2 font-bold text-slate-900">{baris.nama}</td>
                  <td className="px-2 py-2 text-slate-700">{baris.nis}</td>
                  <td className="px-2 py-2">{baris.kelas || '—'}</td>
                  <td className="px-2 py-2 font-bold text-amber-900">{rupiah(baris.tunggakan)}</td>
                  <td className="px-2 py-2">
                    {baris.statusPengajuan === 'belum_mengajukan' ? (
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 font-bold text-amber-950 print:rounded-none print:bg-transparent print:px-0">
                        Belum mengajukan
                      </span>
                    ) : (
                      <span className="rounded-full bg-yellow-300 px-2 py-0.5 font-bold text-yellow-950 print:rounded-none print:bg-transparent print:px-0">
                        Menunggu persetujuan
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2 text-slate-700">
                    {baris.namaWali || '—'}
                    {baris.noWa ? (
                      <>
                        <br />
                        <span className="font-semibold">WA:</span> {baris.noWa}
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function ModalFollowUpPengajuanKegiatan({
  buka,
  onTutup,
  unit,
  labelKegiatan,
  belumMengajukan,
  menungguPersetujuan,
  memuatTunggakan,
  galatTunggakan,
}: {
  buka: boolean
  onTutup: () => void
  unit: string
  labelKegiatan: string
  belumMengajukan: BarisFollowUpPengajuanKegiatan[]
  menungguPersetujuan: BarisFollowUpPengajuanKegiatan[]
  memuatTunggakan?: boolean
  galatTunggakan?: string
}) {
  const [cari, setCari] = useState('')
  const [kelasModal, setKelasModal] = useState('semua')

  const daftarKelas = useMemo(() => {
    const gabung = [...belumMengajukan, ...menungguPersetujuan]
    return [...new Set(gabung.map((s) => s.kelas.trim()).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, 'id', { numeric: true }),
    )
  }, [belumMengajukan, menungguPersetujuan])

  const saring = (daftar: BarisFollowUpPengajuanKegiatan[]) => {
    const kata = cari.trim().toLowerCase()
    return daftar.filter((s) => {
      if (kelasModal !== 'semua' && s.kelas.trim() !== kelasModal) return false
      if (!kata) return true
      const gabung = `${s.nama} ${s.nis} ${s.kelas} ${s.namaWali} ${s.noWa}`.toLowerCase()
      return gabung.includes(kata)
    })
  }

  const belumTampil = useMemo(() => saring(belumMengajukan), [belumMengajukan, cari, kelasModal])
  const menungguTampil = useMemo(() => saring(menungguPersetujuan), [menungguPersetujuan, cari, kelasModal])
  const [portalSiap, setPortalSiap] = useState(false)

  useEffect(() => {
    setPortalSiap(true)
  }, [])

  if (!buka || !portalSiap) return null

  const totalTampil = belumTampil.length + menungguTampil.length
  const tanggalCetak = tanggalDdMmYyyyJakarta()
  const judulLaporanCetak = namaBerkasCetakFollowUp(labelKegiatan)

  const salinRingkasan = async () => {
    const teks = teksRingkasanFollowUp(labelKegiatan, belumTampil, menungguTampil)
    try {
      await navigator.clipboard.writeText(teks)
    } catch {
      window.prompt('Salin ringkasan:', teks)
    }
  }

  const unduhCsv = () => {
    const isi = csvFollowUpPengajuan(belumTampil, menungguTampil)
    const blob = new Blob([`\uFEFF${isi}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${judulLaporanCetak}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const cetak = () => {
    const judulSemula = document.title
    document.title = judulLaporanCetak
    const kembalikanJudul = () => {
      document.title = judulSemula
      window.removeEventListener('afterprint', kembalikanJudul)
    }
    window.addEventListener('afterprint', kembalikanJudul)
    window.print()
    window.setTimeout(kembalikanJudul, 2000)
  }

  const total = belumMengajukan.length + menungguPersetujuan.length

  return createPortal(
    <>
      <style dangerouslySetInnerHTML={{ __html: GAYA_CETAK_FOLLOW_UP }} />
      <ModalKerangka
        cetakPenuh
        lapisan="z-[70]"
        lebar="max-w-5xl"
        judul="Daftar follow-up wali murid"
        keterangan={`${labelKegiatan} · unit ${unit} · ${total} siswa ber-tagihan perlu tindak lanjut`}
        onTutup={onTutup}
      >
        <div id="follow-up-pengajuan-cetak" className="space-y-4 print:space-y-6 print:text-[11px]">
        <header className="follow-up-judul-cetak mb-0 hidden border-b border-slate-300 pb-3 print:mb-4 print:block">
          <h1 className="text-base font-extrabold text-slate-900">{judulLaporanCetak.replace(/_/g, ' ')}</h1>
          <p className="mt-1 text-xs text-slate-700">
            {labelKegiatan} · Unit {unit} · Tanggal cetak {tanggalCetak.slice(0, 2)}/{tanggalCetak.slice(2, 4)}/
            {tanggalCetak.slice(4)}
          </p>
          <p className="mt-1 text-xs font-bold text-slate-800">
            Total {totalTampil} siswa ({belumTampil.length} belum mengajukan, {menungguTampil.length} menunggu persetujuan)
          </p>
        </header>

        {memuatTunggakan ? <p className="text-xs text-slate-500 print:hidden">Memuat data tunggakan unit...</p> : null}
        {galatTunggakan ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 print:hidden">{galatTunggakan}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <p className="text-xs font-bold text-slate-700">
            Ringkasan: <span className="text-amber-900">{belumMengajukan.length} belum mengajukan</span>
            {' · '}
            <span className="text-yellow-800">{menungguPersetujuan.length} menunggu persetujuan</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
            <Search className="size-3.5 shrink-0 text-slate-400" />
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama, NIS, kelas, wali..."
              className="w-full bg-transparent font-medium outline-none"
            />
          </label>
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
            Kelas
            <select
              value={kelasModal}
              onChange={(e) => setKelasModal(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2 py-1 font-bold text-sky-950"
            >
              <option value="semua">Semua</option>
              {daftarKelas.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => void salinRingkasan()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="size-3.5" /> Salin ringkasan
          </button>
          <button
            type="button"
            onClick={unduhCsv}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="size-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={cetak}
            className="inline-flex items-center gap-1 rounded-xl bg-sky-900 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-sky-950"
          >
            <Printer className="size-3.5" /> Cetak / PDF
          </button>
        </div>

        <TabelFollowUp
          judul="Siswa ber-tagihan — belum mengajukan rekomendasi"
          warna="amber"
          daftar={belumTampil}
        />
        <TabelFollowUp
          judul="Siswa ber-tagihan — sudah mengajukan, menunggu persetujuan"
          warna="yellow"
          daftar={menungguTampil}
        />
        </div>
      </ModalKerangka>
    </>,
    document.body,
  )
}