'use client'

import { Save } from 'lucide-react'
import {
  deskripsiTpTerisi,
  gabungMasterTp,
  MAX_DESKRIPSI_TP,
  persenMasterTpTerisi,
  type MasterTpBaris,
} from '@/lib/master-tp-kurmer'
import type { FilterKurmer } from '@/lib/rapor-kurmer'

export function KelolaMasterTpKurmer({
  filter,
  jumlahTp,
  baris,
  onBaris,
  onSimpan,
  menyimpan,
  status,
  galat,
  hanyaBaca = false,
  fokusUrutanTp = 0,
}: {
  filter: FilterKurmer
  jumlahTp: number
  baris: MasterTpBaris[]
  onBaris: (baris: MasterTpBaris[]) => void
  onSimpan: () => void
  menyimpan: boolean
  status: string
  galat: boolean
  hanyaBaca?: boolean
  /** Scroll/fokus ke baris TP tertentu (1–10). */
  fokusUrutanTp?: number
}) {
  const aktif = baris.slice(0, jumlahTp)
  const persen = persenMasterTpTerisi(baris, jumlahTp)
  const semuaTerisi = persen === 100

  const ubahDeskripsi = (urutan: number, deskripsi: string) => {
    const potong = deskripsi.slice(0, MAX_DESKRIPSI_TP)
    onBaris(
      gabungMasterTp(jumlahTp, baris).map((row) =>
        row.urutan_tp === urutan ? { ...row, deskripsi_tp: potong } : row,
      ),
    )
  }

  return (
    <section
      id="kelola-master-tp"
      className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/80 to-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-100 px-4 py-3">
        <div>
          <h3 className="text-sm font-extrabold text-indigo-950">Kelola Master TP (Tujuan Pembelajaran)</h3>
          <p className="text-[11px] text-slate-600">
            {filter.kelas || '—'} · mapel <span className="font-bold">{filter.kodeMapel}</span> · TP1–TP{jumlahTp} · isi
            deskripsi terlebih dahulu sebelum nilai harian dibuka.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
              semuaTerisi ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
            }`}
          >
            Deskripsi TP {persen}%
          </span>
          {hanyaBaca ? null : (
            <button
              type="button"
              onClick={onSimpan}
              disabled={menyimpan || !filter.kelas || !filter.kodeMapel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="size-3.5" /> {menyimpan ? 'Menyimpan…' : 'Simpan Master TP'}
            </button>
          )}
        </div>
      </div>

      {status ? (
        <p
          className={`border-b px-4 py-2 text-xs font-semibold ${
            galat ? 'border-amber-100 bg-amber-50 text-amber-800' : 'border-emerald-100 bg-emerald-50 text-emerald-800'
          }`}
        >
          {status}
        </p>
      ) : null}

      <div className="grid gap-2 p-4 sm:grid-cols-2">
        {aktif.map((row) => {
          const terisi = deskripsiTpTerisi(row.deskripsi_tp)
          const sisa = MAX_DESKRIPSI_TP - row.deskripsi_tp.length
          const fokus = fokusUrutanTp === row.urutan_tp
          return (
            <label
              key={row.urutan_tp}
              id={`master-tp-${row.urutan_tp}`}
              className={`rounded-xl border px-3 py-2 ${
                fokus ? 'border-indigo-500 ring-2 ring-indigo-200' : terisi ? 'border-slate-200 bg-white' : 'border-amber-300 bg-amber-50/50'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-black text-indigo-800">{row.kode_tp || `TP${row.urutan_tp}`}</span>
                <span className={`text-[10px] font-bold tabular-nums ${sisa < 20 ? 'text-amber-700' : 'text-slate-400'}`}>
                  {sisa} karakter tersisa
                </span>
              </div>
              <textarea
                value={row.deskripsi_tp}
                disabled={hanyaBaca}
                rows={2}
                maxLength={MAX_DESKRIPSI_TP}
                onChange={(event) => ubahDeskripsi(row.urutan_tp, event.target.value)}
                placeholder={`Deskripsi capaian TP${row.urutan_tp} (wajib sebelum input nilai)`}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 disabled:bg-slate-100"
              />
              {!terisi && !hanyaBaca ? (
                <p className="mt-1 text-[10px] font-semibold text-amber-800">Belum diisi · kolom nilai TP ini terkunci</p>
              ) : null}
            </label>
          )
        })}
      </div>
    </section>
  )
}

export function tautanKeMasterTp(urutan: number) {
  const el = document.getElementById(`master-tp-${urutan}`)
  const panel = document.getElementById('kelola-master-tp')
  panel?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const input = el?.querySelector('textarea')
  if (input instanceof HTMLTextAreaElement) input.focus()
}