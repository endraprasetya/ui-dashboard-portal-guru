'use client'

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { kosongkanCacheRegistriSiswaPindah, type BarisSiswaPindah } from '@/lib/siswa-pindah'

type Props = {
  unit?: string
}

export function KelolaSiswaPindah({ unit }: Props) {
  const [baris, setBaris] = useState<BarisSiswaPindah[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState('')
  const [form, setForm] = useState({
    nama: '',
    nis: '',
    kelas: '',
    sd_tujuan: '',
    keterangan: '',
  })

  const muat = useCallback(async () => {
    setMemuat(true)
    setGalat('')
    let query = supabase
      .from('siswa_pindah')
      .select('id,nama,nis,kelas,unit,sd_tujuan,keterangan,tanggal_pindah')
      .order('nama', { ascending: true })
    if (unit?.trim()) query = query.eq('unit', unit.trim())
    const { data, error } = await query
    if (error) {
      setGalat(error.message.includes('siswa_pindah') ? 'Jalankan migrasi siswa_pindah di Supabase.' : error.message)
      setBaris([])
    } else {
      setBaris((data || []) as BarisSiswaPindah[])
    }
    setMemuat(false)
  }, [unit])

  useEffect(() => {
    void muat()
  }, [muat])

  async function simpan(event: React.FormEvent) {
    event.preventDefault()
    if (!form.nama.trim()) return
    setGalat('')
    const { error } = await supabase.from('siswa_pindah').insert({
      nama: form.nama.trim(),
      nis: form.nis.trim() || null,
      kelas: form.kelas.trim() || null,
      unit: unit?.trim() || null,
      sd_tujuan: form.sd_tujuan.trim() || null,
      keterangan: form.keterangan.trim() || 'Siswa pindah',
    })
    if (error) {
      setGalat(error.message)
      return
    }
    kosongkanCacheRegistriSiswaPindah()
    setForm({ nama: '', nis: '', kelas: '', sd_tujuan: '', keterangan: '' })
    await muat()
  }

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 shadow-sm">
      <h2 className="text-sm font-extrabold text-amber-950">Arsip siswa pindah</h2>
      <p className="mt-1 text-xs text-amber-900/80">
        Murid di daftar ini tidak masuk rekap syarat pengambilan rapor ASAS / syarat ujian ASAS aktif. Data tagihan
        historis tetap di AMPSS.
      </p>
      {galat ? <p className="mt-2 text-xs font-semibold text-red-700">{galat}</p> : null}
      <form className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" onSubmit={simpan}>
        <input
          required
          placeholder="Nama lengkap"
          value={form.nama}
          onChange={(e) => setForm((f) => ({ ...f, nama: e.target.value }))}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <input
          placeholder="NIS"
          value={form.nis}
          onChange={(e) => setForm((f) => ({ ...f, nis: e.target.value }))}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <input
          placeholder="Kelas"
          value={form.kelas}
          onChange={(e) => setForm((f) => ({ ...f, kelas: e.target.value }))}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <input
          placeholder="SD tujuan"
          value={form.sd_tujuan}
          onChange={(e) => setForm((f) => ({ ...f, sd_tujuan: e.target.value }))}
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-amber-800 px-3 py-2 text-sm font-bold text-white">
          Tambah arsip
        </button>
      </form>
      <div className="mt-3 overflow-x-auto">
        {memuat ? (
          <p className="text-xs text-slate-600">Memuat arsip…</p>
        ) : baris.length === 0 ? (
          <p className="text-xs text-slate-600">Belum ada arsip di Supabase (fallback statis tetap dipakai).</p>
        ) : (
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="text-slate-500">
                <th className="py-1 pr-2 font-semibold">Nama</th>
                <th className="py-1 pr-2 font-semibold">NIS</th>
                <th className="py-1 pr-2 font-semibold">Kelas</th>
                <th className="py-1 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((row) => (
                <tr key={row.id || `${row.nis}-${row.nama}`} className="border-t border-amber-100">
                  <td className="py-1.5 pr-2 font-medium">{row.nama}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{row.nis || '—'}</td>
                  <td className="py-1.5 pr-2">{row.kelas || '—'}</td>
                  <td className="py-1.5 text-slate-600">{row.keterangan || row.sd_tujuan || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  )
}