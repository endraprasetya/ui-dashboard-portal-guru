'use client'

import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { kelasBinaanWaliKelas } from '@/lib/peta-wali-kelas-pengaduan'
import { unitDariAkun } from '@/lib/siswa'
import {
  PILIHAN_ASESMEN_RAPOR_HQ,
  unduhExcelNilaiRaporHqWaliKelas,
} from '@/lib/ekspor-nilai-rapor-hq-wali-kelas'

export function EksporNilaiRaporHqWaliKelas({ currentUser }: { currentUser?: unknown }) {
  const kelasDaftar = useMemo(() => kelasBinaanWaliKelas(currentUser), [currentUser])
  const [kelas, setKelas] = useState('')
  const [asesmen, setAsesmen] = useState<(typeof PILIHAN_ASESMEN_RAPOR_HQ)[number]['kode']>('ASAS')
  const [memuat, setMemuat] = useState(false)
  const [pesan, setPesan] = useState('')
  const kelasAktif = kelas || kelasDaftar[0] || ''

  if (kelasDaftar.length === 0) return null

  const unit = unitDariAkun(currentUser as { unit?: string; sekolah?: string })

  const ekspor = async () => {
    if (!kelasAktif) {
      setPesan('Pilih kelas binaan.')
      return
    }
    setMemuat(true)
    setPesan('')
    const hasil = await unduhExcelNilaiRaporHqWaliKelas({ kelas: kelasAktif, asesmen, unit })
    setMemuat(false)
    if (hasil.galat) {
      setPesan(hasil.galat)
      return
    }
    setPesan(`File Excel nilai HQ kelas ${kelasAktif} (${asesmen}) berhasil diunduh.`)
  }

  return (
    <section className="w-full min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <FileSpreadsheet className="size-6 shrink-0 text-emerald-800 sm:mt-0.5" />
        <div className="min-w-0 w-full flex-1">
          <h3 className="text-sm font-extrabold text-emerald-950">Ekspor Nilai Rapor HQ ke Excel</h3>
          <p className="mt-1 text-xs leading-relaxed text-emerald-900">
            Unduh nilai akhir Hafalan Al-Qur&apos;an siswa kelas binaan untuk input rapor Kurikulum Merdeka. Murid
            berstatus pindah tidak ikut; urutan mengikuti nomor absen resmi.
          </p>
          {kelasDaftar.length === 1 ? (
            <p className="mt-2 text-xs font-bold text-emerald-950">Kelas binaan: {kelasDaftar[0]}</p>
          ) : null}
          <div className="mt-3 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
            {kelasDaftar.length > 1 ? (
              <label className="min-w-0 text-xs font-bold text-emerald-950">
                Kelas
                <select
                  value={kelasAktif}
                  onChange={(e) => setKelas(e.target.value)}
                  className="mt-1 block w-full min-w-0 max-w-full rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-sm font-semibold"
                >
                  {kelasDaftar.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="min-w-0 text-xs font-bold text-emerald-950">
              Asesmen
              <select
                value={asesmen}
                onChange={(e) => setAsesmen(e.target.value as typeof asesmen)}
                className="mt-1 block w-full min-w-0 max-w-full rounded-lg border border-emerald-300 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                {PILIHAN_ASESMEN_RAPOR_HQ.map((item) => (
                  <option key={item.kode} value={item.kode}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={memuat}
              onClick={() => void ekspor()}
              className="inline-flex w-full min-w-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-60 sm:w-auto sm:py-2.5 lg:justify-self-start"
            >
              <Download className="size-4 shrink-0" />
              {memuat ? 'Menyiapkan…' : 'Unduh .xlsx'}
            </button>
          </div>
          {pesan ? <p className="mt-2 break-words text-xs font-semibold text-emerald-900">{pesan}</p> : null}
        </div>
      </div>
    </section>
  )
}