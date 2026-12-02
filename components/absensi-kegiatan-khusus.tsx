'use client'

import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Camera, Send } from 'lucide-react'
import { todayInputValue } from '@/lib/jurnal'
import {
  KATEGORI_KEGIATAN_KHUSUS,
  identitasKegiatan,
  lihatSemuaKegiatan,
  muatKegiatanKhusus,
  ringkasKegiatan,
  simpanKegiatanKhusus,
  type BarisKegiatanKhusus,
  type KategoriKegiatanKhusus,
} from '@/lib/absensi-kegiatan-khusus'

function formatDurasi(menit: number) {
  const jam = Math.floor(menit / 60)
  const sisa = menit % 60
  if (jam <= 0) return `${sisa} mnt`
  if (sisa === 0) return `${jam} jam`
  return `${jam} jam ${sisa} mnt`
}

export function AbsensiKegiatanKhusus({
  user,
  onBack,
  hanyaRekap = false,
}: {
  user: Record<string, unknown> | null
  onBack?: () => void
  hanyaRekap?: boolean
}) {
  const identitas = useMemo(() => identitasKegiatan(user), [user])
  const lihatUnit = lihatSemuaKegiatan(identitas.role) || hanyaRekap
  const [kategori, setKategori] = useState<KategoriKegiatanKhusus | ''>('')
  const [tanggalKegiatan, setTanggalKegiatan] = useState(todayInputValue())
  const [jamMulai, setJamMulai] = useState('')
  const [jamSelesai, setJamSelesai] = useState('')
  const [uraian, setUraian] = useState('')
  const [foto, setFoto] = useState<File | null>(null)
  const [pratinjau, setPratinjau] = useState('')
  const [mengirim, setMengirim] = useState(false)
  const [pesan, setPesan] = useState('')
  const [galat, setGalat] = useState(false)

  const [mode, setMode] = useState<'harian' | 'bulanan'>('harian')
  const [tanggal, setTanggal] = useState(todayInputValue())
  const [bulan, setBulan] = useState(todayInputValue().slice(0, 7))
  const [kategoriFilter, setKategoriFilter] = useState('Semua')
  const [baris, setBaris] = useState<BarisKegiatanKhusus[]>([])
  const [memuat, setMemuat] = useState(false)
  const [galatRekap, setGalatRekap] = useState('')
  const [penyegar, setPenyegar] = useState(0)

  useEffect(() => {
    return () => {
      if (pratinjau) URL.revokeObjectURL(pratinjau)
    }
  }, [pratinjau])

  useEffect(() => {
    let batal = false
    setMemuat(true)
    muatKegiatanKhusus({
      unit: identitas.unit,
      userId: identitas.userId,
      semuaDiUnit: lihatUnit,
      mode,
      tanggal,
      bulan,
      kategori: kategoriFilter,
    }).then((hasil) => {
      if (batal) return
      setBaris(hasil.baris)
      setGalatRekap(hasil.error || '')
      setMemuat(false)
    })
    return () => {
      batal = true
    }
  }, [identitas.unit, identitas.userId, lihatUnit, mode, tanggal, bulan, kategoriFilter, penyegar])

  const ringkas = ringkasKegiatan(baris)

  const pilihFoto = (berkas: File | null) => {
    if (pratinjau) URL.revokeObjectURL(pratinjau)
    setFoto(berkas)
    setPratinjau(berkas ? URL.createObjectURL(berkas) : '')
  }

  const kirim = async () => {
    if (!kategori) {
      setGalat(true)
      setPesan('Pilih salah satu kategori kegiatan terlebih dahulu.')
      return
    }
    if (!foto) {
      setGalat(true)
      setPesan('Ambil foto selfie sebelum mengirim.')
      return
    }
    if (!tanggalKegiatan) {
      setGalat(true)
      setPesan('Isi tanggal kegiatan terlebih dahulu. Tanggal yang sudah lewat boleh dipilih.')
      return
    }
    setMengirim(true)
    setPesan('')
    const hasil = await simpanKegiatanKhusus({
      identitas,
      kategori,
      tanggal: tanggalKegiatan,
      jamMulai,
      jamSelesai,
      uraian,
      foto,
    })
    setMengirim(false)
    if (hasil.error) {
      setGalat(true)
      setPesan(hasil.error)
      return
    }
    setGalat(false)
    setPesan(hasil.peringatanFoto ? `Presensi tersimpan. ${hasil.peringatanFoto}` : 'Presensi kegiatan khusus berhasil dikirim.')
    setKategori('')
    setJamMulai('')
    setJamSelesai('')
    setUraian('')
    pilihFoto(null)
    setMode('harian')
    setTanggal(tanggalKegiatan)
    setBulan(tanggalKegiatan.slice(0, 7))
    setPenyegar((nilai) => nilai + 1)
  }

  return (
    <div className="space-y-4">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300"
        >
          <ArrowLeft className="size-4" /> Kembali ke Menu Absensi
        </button>
      ) : null}

      {!hanyaRekap ? (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Portal Guru</p>
            <h2 className="text-base font-black text-slate-900">Absensi Kegiatan Khusus</h2>
            <p className="mt-1 text-xs text-slate-500">
              {identitas.nama || 'Guru'} · {identitas.nipNiy ? `NIY/NIP ${identitas.nipNiy} · ` : ''}
              Unit {identitas.unit || 'belum terbaca'} · {tanggalKegiatan || 'tanggal belum diisi'}
            </p>
          </div>

          <label className="block text-xs font-bold text-slate-600">
            Tanggal Kegiatan / Tanggal Absen
            <input
              type="date"
              value={tanggalKegiatan}
              onChange={(event) => setTanggalKegiatan(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
            <span className="mt-1 block font-medium text-slate-400">
              Tanggal yang sudah lewat dapat dipilih untuk absen susulan, lalu tersimpan sebagai tanggal kegiatan.
            </span>
          </label>

          <div>
            <p className="text-xs font-extrabold text-slate-700">1. Pilih kegiatan</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {KATEGORI_KEGIATAN_KHUSUS.map((item) => {
                const aktif = kategori === item
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setKategori(item)}
                    className={`rounded-xl border px-3 py-3 text-left text-xs font-bold ${
                      aktif ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    {item}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold text-slate-700">2. Foto selfie</p>
            <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm font-bold text-slate-700 hover:border-emerald-500">
              <Camera className="size-4" /> Ambil atau unggah selfie
              <input
                type="file"
                accept="image/*"
                capture="user"
                className="sr-only"
                onChange={(event) => pilihFoto(event.target.files?.[0] || null)}
              />
            </label>
            {pratinjau ? (
              <img src={pratinjau} alt="Pratinjau selfie" className="mt-3 h-40 w-40 rounded-2xl object-cover" />
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-slate-600">
              Jam mulai
              <input
                type="time"
                value={jamMulai}
                onChange={(event) => setJamMulai(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <span className="mt-1 block font-medium text-slate-400">Kosongkan untuk memakai waktu kirim.</span>
            </label>
            <label className="text-xs font-bold text-slate-600">
              Jam selesai
              <input
                type="time"
                value={jamSelesai}
                onChange={(event) => setJamSelesai(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-bold text-slate-600">
            Uraian
            <textarea
              value={uraian}
              onChange={(event) => setUraian(event.target.value)}
              rows={2}
              placeholder="Catatan singkat kegiatan (opsional)"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>

          <button
            type="button"
            onClick={() => void kirim()}
            disabled={mengirim}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <Send className="size-4" /> {mengirim ? 'Mengirim...' : 'Kirim'}
          </button>
          {pesan ? (
            <p className={`rounded-xl px-3 py-2 text-sm ${galat ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{pesan}</p>
          ) : null}
        </section>
      ) : (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Kepala Sekolah</p>
          <h2 className="text-base font-black text-slate-900">Rekap Absensi Kegiatan Khusus</h2>
          <p className="mt-1 text-xs text-slate-500">Unit {identitas.unit || 'belum terbaca'}</p>
        </div>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-sm font-extrabold text-slate-900">Rekap Presensi</h3>
          <p className="text-xs font-bold text-slate-600">
            {ringkas.jumlah} presensi · total durasi {formatDurasi(ringkas.durasiMenit)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('harian')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${mode === 'harian' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            Filter harian
          </button>
          <button
            type="button"
            onClick={() => setMode('bulanan')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${mode === 'bulanan' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          >
            Filter bulanan
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {mode === 'harian' ? (
            <label className="text-xs font-bold text-slate-600">
              Tanggal
              <input
                type="date"
                value={tanggal}
                onChange={(event) => setTanggal(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          ) : (
            <label className="text-xs font-bold text-slate-600">
              Bulan
              <input
                type="month"
                value={bulan}
                onChange={(event) => setBulan(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          )}
          <label className="text-xs font-bold text-slate-600">
            Kategori
            <select
              value={kategoriFilter}
              onChange={(event) => setKategoriFilter(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="Semua">Semua kategori</option>
              {KATEGORI_KEGIATAN_KHUSUS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-600">
            Unit
            <input value={identitas.unit || '-'} readOnly className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm" />
          </label>
        </div>

        {galatRekap ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{galatRekap}</p> : null}
        {memuat ? <p className="text-sm text-slate-500">Memuat rekap...</p> : null}
        {!memuat && !galatRekap && baris.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada presensi pada filter ini.</p>
        ) : null}

        <ul className="divide-y divide-slate-100">
          {baris.map((row) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-extrabold text-slate-900">
                  {row.nama_guru || 'Guru'} · {row.kategori}
                </p>
                <p className="text-xs text-slate-500">
                  {row.tanggal_kegiatan} · {row.jam_mulai || '-'}
                  {row.jam_selesai ? `–${row.jam_selesai}` : ''} · {row.unit}
                  {row.durasi_menit != null ? ` · ${formatDurasi(row.durasi_menit)}` : ''}
                </p>
                {row.uraian ? <p className="mt-1 text-xs text-slate-600">{row.uraian}</p> : null}
              </div>
              {row.foto_selfie_url ? (
                <a href={row.foto_selfie_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-800 underline">
                  Lihat selfie
                </a>
              ) : (
                <span className="text-xs text-slate-400">Tanpa foto</span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
