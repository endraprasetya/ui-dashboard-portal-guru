'use client'

import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function ModalKerangka({
  judul,
  keterangan,
  onTutup,
  children,
  lebar = 'max-w-3xl',
  lapisan = 'z-50',
  cetakPenuh = false,
}: {
  judul: string
  keterangan?: string
  onTutup: () => void
  children: ReactNode
  lebar?: string
  lapisan?: string
  /** Lepas batas tinggi modal saat cetak (follow-up wali murid, dll.). */
  cetakPenuh?: boolean
}) {
  const overlay = cetakPenuh
    ? `overlay-follow-up-cetak ${lapisan}`
    : `${lapisan}`
  return (
    <div
      className={`fixed inset-0 ${overlay} grid place-items-center bg-slate-900/45 p-3 sm:p-4`}
      onClick={onTutup}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${lebar} bg-white shadow-xl ${
          cetakPenuh
            ? 'follow-up-cetak-dialog max-h-[90vh] overflow-hidden rounded-2xl'
            : 'max-h-[90vh] overflow-hidden rounded-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 ${cetakPenuh ? 'print:hidden' : ''}`}
        >
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">{judul}</h2>
            {keterangan ? <p className="mt-0.5 text-xs text-slate-500">{keterangan}</p> : null}
          </div>
          <button type="button" onClick={onTutup} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100" aria-label="Tutup">
            <X className="size-4" />
          </button>
        </div>
        <div
          className={
            cetakPenuh
              ? 'follow-up-cetak-isi max-h-[calc(90vh-4rem)] overflow-y-auto px-4 py-3'
              : 'max-h-[calc(90vh-4rem)] overflow-y-auto px-4 py-3'
          }
        >
          {children}
        </div>
      </div>
    </div>
  )
}
