'use client'

import { useMemo, useState } from 'react'
import { Copy, Download, Printer, Search } from 'lucide-react'
import { ModalKerangka } from '@/components/kepsek/modal-kerangka'
import {
  csvFollowUpPengajuan,
  teksRingkasanFollowUp,
  type BarisFollowUpPengajuanKegiatan,
} from '@/lib/kepsek-follow-up-pengajuan-kegiatan'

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
    <RemoteSection id={judul}>
      <h3 className={`rounded-xl px-3 py-2 text-xs font-extrabold ${latar}`}>
        {judul} ({daftar.length})
      </h3>
      {daftar.length === 0 ? (
        <p className="mt-2 text-xs text-slate-500">Tidak ada siswa pada kategori ini.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-[720px] w-full text-left text-[11px]">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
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
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 font-bold text-amber-950">Belum mengajukan</span>
                    ) : (
                      <span className="rounded-full bg-yellow-300 px-2 py-0.5 font-bold text-yellow-950">Menunggu persetujuan</span>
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
    </RemoteSection>
  )
}

function RemoteSection({ id, children }: { id: string; children: React.ReactNode }) {
  return <section aria-labelledby={id}>{children}</section>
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

  if (!buka) return null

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
    a.download = `follow-up-pengajuan-${unit.replace(/\s+/g, '-').toLowerCase()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const cetak = () => window.print()

  const total = belumMengajukan.length + menungguPersetujuan.length

  return (
    <ModalKerangka
      lapisan="z-[70]"
      lebar="max-w-5xl"
      judul="Daftar follow-up wali murid"
      keterangan={`${labelKegiatan} · unit ${unit} · ${total} siswa ber-tagihan perlu tindak lanjut`}
      onTutup={onTutup}
    >
      <div id="follow-up-pengajuan-cetak" className="space-y-4 print:text-[11px]">
        {memuatTunggakan ? <p className="text-xs text-slate-500">Memuat data tunggakan unit...</p> : null}
        {galatTunggakan ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">{galatTunggakan}</p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <p className="text-xs font-bold text-slate-700">
            Ringkasan: <span className="text-amber-900">{belumMengajukan.length} belum mengajukan</span>
            {' · '}
            <span className="text-yellow-800">{menungguPersetujuan.length} menunggu persetujuan</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <label className="flex flex-1 min-w-[12rem] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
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
  )
}