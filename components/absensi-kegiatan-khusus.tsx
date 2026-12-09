'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Camera, Send } from 'lucide-react'
import { todayInputValue } from '@/lib/jurnal'
import {
  JP_BIMBEL,
  KATEGORI_KEGIATAN_KHUSUS,
  MENIT_AWAL_PER_JP_BIMBEL,
  detailBimbelLengkap,
  identitasKegiatan,
  lihatSemuaKegiatan,
  muatKegiatanKhusus,
  ringkasKegiatan,
  simpanKegiatanKhusus,
  susunDetailBimbel,
  totalMenitBimbel,
  type BarisKegiatanKhusus,
  type DetailJamBimbel,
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
  const [modalBimbel, setModalBimbel] = useState(false)
  const [menitPerJp, setMenitPerJp] = useState(MENIT_AWAL_PER_JP_BIMBEL)
  const [jpDipilih, setJpDipilih] = useState<number[]>([])
  const [detailBimbel, setDetailBimbel] = useState<DetailJamBimbel | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const menggambar = useRef(false)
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

  useEffect(() => {
    if (!modalBimbel) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#0f172a'
  }, [modalBimbel])

  const ringkas = ringkasKegiatan(baris)
  const totalMenitModal = totalMenitBimbel(jpDipilih.length, menitPerJp)

  const pilihFoto = (berkas: File | null) => {
    if (pratinjau) URL.revokeObjectURL(pratinjau)
    setFoto(berkas)
    setPratinjau(berkas ? URL.createObjectURL(berkas) : '')
  }

  const pilihKategori = (item: KategoriKegiatanKhusus) => {
    setKategori(item)
    if (item === 'Les Bimbel') {
      setModalBimbel(true)
      return
    }
    setDetailBimbel(null)
  }

  const pilihJp = (jp: number) => {
    setJpDipilih((sekarang) => (sekarang.includes(jp) ? sekarang.filter((item) => item !== jp) : [...sekarang, jp].sort((a, b) => a - b)))
  }

  const posisiKanvas = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    if (!canvas) return [0, 0]
    const rect = canvas.getBoundingClientRect()
    return [((event.clientX - rect.left) * canvas.width) / rect.width, ((event.clientY - rect.top) * canvas.height) / rect.height]
  }

  const mulaiTandaTangan = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    menggambar.current = true
    canvas.setPointerCapture(event.pointerId)
    const [x, y] = posisiKanvas(event)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const gambarTandaTangan = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!menggambar.current) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const [x, y] = posisiKanvas(event)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const selesaiTandaTangan = () => {
    menggambar.current = false
  }

  const hapusTandaTangan = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  const tandaTanganTerisi = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return ''
    const pixel = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    const ada = pixel.some((nilai) => nilai !== 0)
    return ada ? canvas.toDataURL('image/png') : ''
  }

  const simpanPengaturanBimbel = () => {
    const tanda = tandaTanganTerisi()
    const detail = susunDetailBimbel({
      userId: identitas.userId,
      nama: identitas.nama,
      tanggal: tanggalKegiatan,
      jamPelajaran: jpDipilih,
      menitPerJp,
      tandaTangan: tanda,
    })
    if (!detailBimbelLengkap(detail)) {
      setGalat(true)
      setPesan('Pilih minimal satu JP, isi menit per JP, lalu bubuhkan tanda tangan sebelum menyimpan Les Bimbel.')
      return
    }
    setDetailBimbel(detail)
    setKategori('Les Bimbel')
    setModalBimbel(false)
    setGalat(false)
    setPesan(`Les Bimbel siap dikirim. Total jam mengajar: ${detail?.total_menit} menit (JP ${detail?.jam_pelajaran.join(', ')}).`)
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
    if (kategori === 'Les Bimbel' && !detailBimbelLengkap(detailBimbel)) {
      setGalat(true)
      setPesan('Lengkapi modal Les Bimbel: pilih JP, menit per JP, dan tanda tangan.')
      setModalBimbel(true)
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
      detailBimbel,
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
    setDetailBimbel(null)
    setJpDipilih([])
    hapusTandaTangan()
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
                    onClick={() => pilihKategori(item)}
                    className={`rounded-xl border px-3 py-2 text-left leading-tight ${
                      aktif ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-400'
                    }`}
                  >
                    <span className="block text-xs font-bold">{item === 'Jam Pengganti' ? 'Jam Pengganti' : item}</span>
                    {item === 'Jam Pengganti' ? (
                      <span className={`mt-0.5 block text-[10px] font-medium ${aktif ? 'text-emerald-100' : 'text-slate-500'}`}>Guru Pengganti</span>
                    ) : null}
                  </button>
                )
              })}
            </div>
            {detailBimbel ? (
              <p className="mt-2 text-xs font-semibold text-emerald-800">
                Total jam mengajar: {detailBimbel.total_menit} menit · JP {detailBimbel.jam_pelajaran.join(', ')} · {detailBimbel.nama_guru || identitas.nama}
              </p>
            ) : null}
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
                  {row.total_menit != null ? ` · total ${row.total_menit} menit` : ''}
                </p>
                {row.detail_jam_bimbel?.jam_pelajaran?.length ? (
                  <p className="mt-1 text-xs text-slate-600">
                    JP {row.detail_jam_bimbel.jam_pelajaran.join(', ')} · {row.detail_jam_bimbel.menit_per_jp} mnt/JP
                    {row.detail_jam_bimbel.tanda_tangan || row.tanda_tangan ? ' · tanda tangan tersimpan' : ''}
                  </p>
                ) : null}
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
      {modalBimbel ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-4 shadow-xl" role="dialog" aria-labelledby="judul-les-bimbel">
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Absensi Kegiatan Khusus</p>
            <h3 id="judul-les-bimbel" className="text-base font-black text-slate-900">Les Bimbel</h3>
            <p className="mt-1 text-xs text-slate-500">
              {identitas.nama || 'Guru login'} · {tanggalKegiatan || 'tanggal belum diisi'}
            </p>
            <p className="mt-2 text-sm font-extrabold text-slate-800">Total jam mengajar : {totalMenitModal} menit</p>
            <p className="mt-1 text-xs text-slate-500">Pilih satu atau beberapa jam pelajaran yang Anda ajar. Maksimal 5 JP.</p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {JP_BIMBEL.map((jp) => {
                const aktif = jpDipilih.includes(jp)
                return (
                  <button
                    key={jp}
                    type="button"
                    onClick={() => pilihJp(jp)}
                    className={`rounded-xl border px-1 py-2 text-center text-[11px] font-bold ${aktif ? 'border-emerald-700 bg-emerald-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
                  >
                    JP {jp}
                  </button>
                )
              })}
            </div>
            <label className="mt-3 block text-xs font-bold text-slate-600">
              Menit tiap jam pelajaran
              <input
                type="number"
                min={1}
                value={menitPerJp}
                onChange={(event) => setMenitPerJp(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="mt-3">
              <p className="text-xs font-bold text-slate-700">Tanda tangan guru</p>
              <canvas
                ref={canvasRef}
                width={320}
                height={140}
                onPointerDown={mulaiTandaTangan}
                onPointerMove={gambarTandaTangan}
                onPointerUp={selesaiTandaTangan}
                onPointerLeave={selesaiTandaTangan}
                className="mt-1 w-full touch-none rounded-lg border border-slate-300 bg-white"
              />
              <button type="button" onClick={hapusTandaTangan} className="mt-2 text-[11px] font-bold text-slate-500">
                Hapus tanda tangan
              </button>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setModalBimbel(false)} className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-bold text-slate-700">
                Tutup
              </button>
              <button type="button" onClick={simpanPengaturanBimbel} className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white">
                Simpan Les Bimbel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
