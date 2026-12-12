'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  muatPantauanKurmerKepsek,
  type BarisPantauanNilaiKurmer,
  type BarisPantauanTpKurmer,
  type BarisStatusRaporKurmer,
} from '@/lib/pantauan-kurmer-kepsek'
import type { JenisAsesmenKurmer } from '@/lib/rapor-kurmer'

type SubTab = 'tp' | 'nilai' | 'status'

function BadgeStatusRapor({ status }: { status: BarisStatusRaporKurmer['status'] }) {
  const kelas =
    status === 'Siap'
      ? 'bg-emerald-100 text-emerald-800'
      : status === 'TP belum lengkap'
        ? 'bg-amber-100 text-amber-900'
        : 'bg-rose-100 text-rose-800'
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${kelas}`}>{status}</span>
}

export function PantauanKurmerKepsek({
  tahunAjaran,
  semester,
  kelasDaftar,
  jumlahSiswaPerKelas,
  asesmen,
  currentUser,
}: {
  tahunAjaran: string
  semester: string
  kelasDaftar: string[]
  jumlahSiswaPerKelas: Record<string, number>
  asesmen: JenisAsesmenKurmer
  currentUser?: { unit?: string; sekolah?: string } | null
}) {
  const [sub, setSub] = useState<SubTab>('status')
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState('')
  const [filterKelas, setFilterKelas] = useState('semua')
  const [filterMapel, setFilterMapel] = useState('semua')
  const [tp, setTp] = useState<BarisPantauanTpKurmer[]>([])
  const [nilai, setNilai] = useState<BarisPantauanNilaiKurmer[]>([])
  const [status, setStatus] = useState<BarisStatusRaporKurmer[]>([])

  useEffect(() => {
    let batal = false
    setMemuat(true)
    setGalat('')
    muatPantauanKurmerKepsek({
      tahunAjaran,
      semester,
      kelasDaftar,
      jumlahSiswaPerKelas,
      asesmen,
      currentUser,
    }).then((hasil) => {
      if (batal) return
      if (hasil.galat) setGalat(hasil.galat)
      setTp(hasil.tp)
      setNilai(hasil.nilai)
      setStatus(hasil.status)
      setMemuat(false)
    })
    return () => {
      batal = true
    }
  }, [tahunAjaran, semester, kelasDaftar, jumlahSiswaPerKelas, asesmen, currentUser])

  const daftarMapel = useMemo(() => {
    const kode = new Set<string>()
    for (const row of status) kode.add(row.mapel.kode)
    return [...kode].sort()
  }, [status])

  const filterBaris = <T extends { kelas: string; mapel: { kode: string } }>(baris: T[]) =>
    baris.filter((row) => {
      if (filterKelas !== 'semua' && row.kelas !== filterKelas) return false
      if (filterMapel !== 'semua' && row.mapel.kode !== filterMapel) return false
      return true
    })

  const SUB: { id: SubTab; label: string }[] = [
    { id: 'status', label: 'Status Rapor' },
    { id: 'tp', label: 'Input TP' },
    { id: 'nilai', label: 'Daftar Nilai' },
  ]

  const tpTampil = filterBaris(tp)
  const nilaiTampil = filterBaris(nilai)
  const statusTampil = filterBaris(status)

  return (
    <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
      <h3 className="text-sm font-extrabold text-[#143d32]">Pantauan Rapor Kurikulum Merdeka</h3>
      <p className="mt-1 text-xs text-slate-600">
        Kelengkapan master TP, nilai formatif (TP/ASTS/ASAS), dan kesiapan rapor per kelas × mapel (menghormati filter unit).
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <label className="text-[11px] font-bold text-slate-600">
          Kelas
          <select
            value={filterKelas}
            onChange={(event) => setFilterKelas(event.target.value)}
            className="mt-0.5 block rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
          >
            <option value="semua">Semua</option>
            {kelasDaftar.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-bold text-slate-600">
          Mapel (kode)
          <select
            value={filterMapel}
            onChange={(event) => setFilterMapel(event.target.value)}
            className="mt-0.5 block rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
          >
            <option value="semua">Semua</option>
            {daftarMapel.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-1">
        {SUB.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSub(item.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              sub === item.id ? 'bg-[#143d32] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {galat ? <p className="mt-2 text-xs font-semibold text-red-700">{galat}</p> : null}
      {memuat ? (
        <p className="mt-4 text-sm text-slate-500">Memuat pantauan Kurmer…</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          {sub === 'tp' ? (
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="border-b p-2">Kelas</th>
                  <th className="border-b p-2">Mapel</th>
                  <th className="border-b p-2">TP terisi</th>
                  <th className="border-b p-2">%</th>
                  <th className="border-b p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {tpTampil.map((row) => (
                  <tr key={`${row.kelas}-${row.mapel.kode}`}>
                    <td className="border-b p-2">{row.kelas}</td>
                    <td className="border-b p-2 font-semibold">{row.mapel.nama}</td>
                    <td className="border-b p-2 tabular-nums">
                      {row.tpTerisi}/{row.jumlahTp}
                    </td>
                    <td className="border-b p-2 tabular-nums">{row.persenTp}%</td>
                    <td className="border-b p-2 text-xs font-bold">{row.statusTp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {sub === 'nilai' ? (
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="border-b p-2">Kelas</th>
                  <th className="border-b p-2">Mapel</th>
                  <th className="border-b p-2">Siswa</th>
                  <th className="border-b p-2">Nilai terisi</th>
                  <th className="border-b p-2">ASTS</th>
                  <th className="border-b p-2">ASAS</th>
                  <th className="border-b p-2">%</th>
                </tr>
              </thead>
              <tbody>
                {nilaiTampil.map((row) => (
                  <tr key={`${row.kelas}-${row.mapel.kode}-nilai`}>
                    <td className="border-b p-2">{row.kelas}</td>
                    <td className="border-b p-2 font-semibold">{row.mapel.nama}</td>
                    <td className="border-b p-2 tabular-nums">{row.jumlahSiswa}</td>
                    <td className="border-b p-2 tabular-nums">
                      {row.nilaiLengkap}/{row.jumlahSiswa}
                    </td>
                    <td className="border-b p-2 tabular-nums">{row.astsTerisi}</td>
                    <td className="border-b p-2 tabular-nums">{row.asasTerisi}</td>
                    <td className="border-b p-2 tabular-nums">{row.persenNilai}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {sub === 'status' ? (
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="border-b p-2">Kelas</th>
                  <th className="border-b p-2">Mapel</th>
                  <th className="border-b p-2">TP</th>
                  <th className="border-b p-2">Nilai</th>
                  <th className="border-b p-2">Status rapor</th>
                </tr>
              </thead>
              <tbody>
                {statusTampil.map((row) => (
                  <tr key={`${row.kelas}-${row.mapel.kode}-st`}>
                    <td className="border-b p-2">{row.kelas}</td>
                    <td className="border-b p-2 font-semibold">{row.mapel.nama}</td>
                    <td className="border-b p-2 tabular-nums">{row.persenTp}%</td>
                    <td className="border-b p-2 tabular-nums">{row.persenNilai}%</td>
                    <td className="border-b p-2">
                      <BadgeStatusRapor status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}

          {tpTampil.length === 0 && nilaiTampil.length === 0 && statusTampil.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">Tidak ada baris pantauan untuk filter ini.</p>
          ) : null}
        </div>
      )}
    </div>
  )
}