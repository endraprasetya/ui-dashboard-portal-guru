'use client'

import { X } from 'lucide-react'
import { AbsensiKegiatanKhusus } from '@/components/absensi-kegiatan-khusus'

export function ModalKegiatanKhusus({
  unit,
  onTutup,
}: {
  unit: string
  onTutup: () => void
}) {
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 p-3 sm:items-center">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-[#f4f7f5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <h2 className="text-sm font-black text-slate-900">Absensi Kegiatan Khusus</h2>
          <button type="button" onClick={onTutup} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Tutup">
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AbsensiKegiatanKhusus
            hanyaRekap
            user={{ unit, role: 'Kepala Sekolah', nama_lengkap: 'Kepala Sekolah' }}
          />
        </div>
      </div>
    </div>
  )
}
