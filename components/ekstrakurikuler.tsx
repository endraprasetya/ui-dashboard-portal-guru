'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Save, Trash2 } from 'lucide-react'
import { PortalGuruNav } from '@/components/portal-guru-nav'
import {
  daftarkanPesertaEkstra,
  fetchAbsensiEkstra,
  fetchKegiatanEkstra,
  fetchMateriEkstra,
  fetchPenilaianEkstra,
  fetchPesertaEkstra,
  fetchSiswaEkstra,
  hapusMateriEkstra,
  hapusPesertaEkstra,
  pastikanKepanduanWajib,
  simpanAbsensiEkstraBatch,
  simpanMateriEkstra,
  simpanPenilaianEkstra,
  type MateriEkstra,
  type PesertaEkstra,
  type SiswaEkstra,
} from '@/lib/ekstra-data'
import {
  genderSiswaDariKelas,
  kegiatanCocokGender,
  labelStatusAbsensi,
  parseNilaiPraktek,
  predikatNilaiEkstra,
  type KegiatanEkstra,
  type StatusAbsensiEkstra,
} from '@/lib/ekstrakurikuler'
import { teacherName } from '@/lib/jurnal'
import {
  bolehAksesMenuEkstrakurikuler,
  bolehFilterSemuaRombelEkstra,
  kelasBinaanWaliKelasEkstra,
  kelasTerikatEkstra,
  opsiFilterRombelUntukGuru,
  rombelEkstraDefaultUntukGuru,
} from '@/lib/peta-wali-kelas-pengaduan'
import { unitLogin } from '@/lib/siswa'

type TabEkstra = 'peserta' | 'absensi' | 'materi' | 'nilai'

const TAB: { id: TabEkstra; label: string }[] = [
  { id: 'peserta', label: 'Peserta' },
  { id: 'absensi', label: 'Absensi' },
  { id: 'materi', label: 'Materi' },
  { id: 'nilai', label: 'Nilai Praktek' },
]

export function EkstrakurikulerHalaman() {
  const [user, setUser] = useState<any>(null)
  const [siap, setSiap] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user_session')
      const sesi = raw ? JSON.parse(raw) : null
      if (!sesi) {
        window.location.replace('/')
        return
      }
      if (!bolehAksesMenuEkstrakurikuler(sesi)) {
        window.location.replace('/')
        return
      }
      setUser(sesi)
      setSiap(true)
    } catch {
      window.location.replace('/')
    }
  }, [])

  if (!siap || !user) {
    return <main className="grid min-h-screen place-items-center text-sm text-slate-500">Memeriksa sesi…</main>
  }

  const unitTampil = String(user.unit && user.unit !== 'Semua Unit' ? user.unit : '')
  const nama = teacherName(user)

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-violet-600 text-sm font-black text-white shadow">
              PG
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900">Portal Guru</h1>
              <p className="text-[11px] font-medium text-slate-500">Ekstrakurikuler kelas 4–6 {unitTampil ? `· ${unitTampil}` : ''}</p>
            </div>
          </div>
          <p className="hidden text-right text-xs font-bold text-slate-700 sm:block">{nama}</p>
        </div>
        <PortalGuruNav currentUser={user} />
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <EkstrakurikulerPanel currentUser={user} onBack={() => window.location.assign('/')} />
      </main>
    </div>
  )
}

export function EkstrakurikulerPanel({ currentUser, onBack }: { currentUser?: any; onBack: () => void }) {
  const guru = teacherName(currentUser)
  const unit = unitLogin(currentUser)
  const [tab, setTab] = useState<TabEkstra>('peserta')
  const [filterKelas, setFilterKelas] = useState(() => rombelEkstraDefaultUntukGuru(currentUser))
  const rombelWali = useMemo(() => kelasBinaanWaliKelasEkstra(currentUser), [currentUser])
  const opsiFilterRombel = useMemo(() => opsiFilterRombelUntukGuru(currentUser), [currentUser])
  const kunciFilter = useMemo(
    () => kelasTerikatEkstra(currentUser, filterKelas),
    [currentUser, filterKelas],
  )
  const [kegiatanList, setKegiatanList] = useState<KegiatanEkstra[]>([])
  const [ekstraId, setEkstraId] = useState('')
  const [siswa, setSiswa] = useState<SiswaEkstra[]>([])
  const [peserta, setPeserta] = useState<PesertaEkstra[]>([])
  const [materi, setMateri] = useState<MateriEkstra[]>([])
  const [tanggalAbsen, setTanggalAbsen] = useState(() => new Date().toISOString().slice(0, 10))
  const [absensi, setAbsensi] = useState<Record<string, StatusAbsensiEkstra>>({})
  const [penilaian, setPenilaian] = useState<Map<string, { nilai: string; keterangan: string }>>(new Map())
  const [formMateri, setFormMateri] = useState({ tanggal: '', topik: '', ringkasan: '' })
  const [memuat, setMemuat] = useState(true)
  const [menyimpan, setMenyimpan] = useState(false)
  const [status, setStatus] = useState('')
  const [galat, setGalat] = useState(false)

  const kegiatan = useMemo(() => kegiatanList.find((k) => k.id === ekstraId), [kegiatanList, ekstraId])

  useEffect(() => {
    const terikat = kelasTerikatEkstra(currentUser, filterKelas)
    if (terikat !== filterKelas) setFilterKelas(terikat)
  }, [currentUser, filterKelas])

  const genderRombel = useMemo(() => {
    if (kunciFilter === 'semua') return null
    return genderSiswaDariKelas(kunciFilter)
  }, [kunciFilter])

  const kegiatanPilihan = useMemo(() => {
    return kegiatanList.filter((k) => {
      if (genderRombel) return kegiatanCocokGender(k, genderRombel)
      if (siswa.length === 0) return true
      return siswa.some((s) => kegiatanCocokGender(k, s.gender))
    })
  }, [kegiatanList, siswa, genderRombel])

  const petaSiswa = useMemo(() => new Map(siswa.map((s) => [s.nis, s])), [siswa])
  const petaPeserta = useMemo(() => new Map(peserta.map((p) => [p.nis, p])), [peserta])

  const pesertaAktif = useMemo(() => {
    return peserta
      .map((p) => {
        const profil = petaSiswa.get(p.nis)
        if (profil) return { ...profil, wajib: p.wajib, pesertaId: p.id }
        return {
          nis: p.nis,
          nama_siswa: `Siswa NIS ${p.nis}`,
          kelas: p.kelas,
          unit: '',
          gender: genderSiswaDariKelas(p.kelas),
          wajib: p.wajib,
          pesertaId: p.id,
        }
      })
      .filter((row) => !kegiatan || kegiatanCocokGender(kegiatan, row.gender))
  }, [peserta, petaSiswa, kegiatan])

  const nisPesertaFilter = useMemo(() => pesertaAktif.map((p) => p.nis), [pesertaAktif])

  const muatDasar = useCallback(async () => {
    setMemuat(true)
    setGalat(false)
    const rombelMuat = kelasTerikatEkstra(currentUser, filterKelas)
    const [kg, sw] = await Promise.all([fetchKegiatanEkstra(), fetchSiswaEkstra(rombelMuat, currentUser)])
    if (kg.error) {
      setGalat(true)
      setStatus(kg.error)
    }
    setKegiatanList(kg.data)
    setSiswa(sw.data)
    if (sw.error) {
      setGalat(true)
      setStatus(sw.error)
    }

    if (kg.data.length) {
      setEkstraId(
        (prev) =>
          prev ||
          kg.data.find((k) => /kepanduan/i.test(k.kode) || /kepanduan/i.test(k.nama))?.id ||
          kg.data[0]?.id ||
          '',
      )
    }

    if (kg.data.length && sw.data.length) {
      const sync = await pastikanKepanduanWajib(sw.data, kg.data, unit)
      if (!sync.ok) {
        setGalat(true)
        setStatus(sync.error)
      }
    }
    setMemuat(false)
  }, [currentUser, filterKelas, unit])

  useEffect(() => {
    void muatDasar()
  }, [muatDasar])

  useEffect(() => {
    if (ekstraId || kegiatanList.length === 0) return
    setEkstraId(
      kegiatanList.find((k) => /kepanduan/i.test(k.kode) || /kepanduan/i.test(k.nama))?.id || kegiatanList[0].id,
    )
  }, [kegiatanList, ekstraId])

  useEffect(() => {
    if (!ekstraId || kegiatanPilihan.length === 0) return
    if (!kegiatanPilihan.some((k) => k.id === ekstraId)) {
      setEkstraId(kegiatanPilihan[0].id)
    }
  }, [ekstraId, kegiatanPilihan])

  useEffect(() => {
    if (!ekstraId) return
    let batal = false
    ;(async () => {
      const [ps, mt] = await Promise.all([
        fetchPesertaEkstra(ekstraId, kunciFilter, unit),
        fetchMateriEkstra(ekstraId, kunciFilter, unit),
      ])
      if (batal) return
      if (ps.error) {
        setGalat(true)
        setStatus(ps.error)
      }
      if (mt.error) {
        setGalat(true)
        setStatus(mt.error)
      }
      setPeserta(ps.data)

      const nisFilter = ps.data.map((p) => p.nis)
      const pn = await fetchPenilaianEkstra(ekstraId, nisFilter.length ? nisFilter : undefined)
      if (batal) return
      if (pn.error) {
        setGalat(true)
        setStatus(pn.error)
      }
      setMateri(mt.data)
      const draft = new Map<string, { nilai: string; keterangan: string }>()
      for (const [nis, row] of pn.data) {
        draft.set(nis, {
          nilai: row.nilai_praktek == null ? '' : String(row.nilai_praktek),
          keterangan: row.keterangan,
        })
      }
      setPenilaian(draft)
    })()
    return () => {
      batal = true
    }
  }, [ekstraId, unit, kunciFilter, siswa])

  useEffect(() => {
    if (!ekstraId || tab !== 'absensi') return
    fetchAbsensiEkstra(ekstraId, tanggalAbsen, nisPesertaFilter.length ? nisPesertaFilter : undefined).then((hasil) => {
      if (hasil.error) {
        setGalat(true)
        setStatus(hasil.error)
        return
      }
      const draft: Record<string, StatusAbsensiEkstra> = {}
      for (const [nis, row] of hasil.data) draft[nis] = row.status
      setAbsensi(draft)
    })
  }, [ekstraId, tanggalAbsen, tab, nisPesertaFilter])

  const tambahPeserta = async (s: SiswaEkstra) => {
    if (!kegiatan) return
    setMenyimpan(true)
    const hasil = await daftarkanPesertaEkstra({ ekstra: kegiatan, siswa: s, unit })
    if (!hasil.ok) {
      setGalat(true)
      setStatus(hasil.error)
    } else {
      const ps = await fetchPesertaEkstra(ekstraId, kunciFilter, unit)
      setPeserta(ps.data)
      setStatus(`${s.nama_siswa} terdaftar pada ${kegiatan.nama}.`)
      setGalat(false)
    }
    setMenyimpan(false)
  }

  const lepasPeserta = async (p: PesertaEkstra) => {
    setMenyimpan(true)
    const hasil = await hapusPesertaEkstra(p)
    if (!hasil.ok) {
      setGalat(true)
      setStatus(hasil.error)
    } else {
      setPeserta((current) => current.filter((row) => row.id !== p.id))
      setGalat(false)
      setStatus('Peserta dilepas dari kegiatan.')
    }
    setMenyimpan(false)
  }

  const simpanAbsensi = async () => {
    if (!ekstraId) return
    setMenyimpan(true)
    const baris = pesertaAktif.map((row) => ({
      nis: row.nis,
      status: absensi[row.nis] || 'alfa',
    }))
    const hasil = await simpanAbsensiEkstraBatch({ ekstra_id: ekstraId, tanggal: tanggalAbsen, unit, baris })
    setMenyimpan(false)
    if (!hasil.ok) {
      setGalat(true)
      setStatus(hasil.error)
    } else {
      setGalat(false)
      setStatus(`Absensi ${tanggalAbsen} tersimpan (${baris.length} peserta).`)
    }
  }

  const simpanMateriHandler = async () => {
    if (!ekstraId || !formMateri.tanggal || !formMateri.topik.trim()) return
    setMenyimpan(true)
    const hasil = await simpanMateriEkstra({
      ekstra_id: ekstraId,
      tanggal: formMateri.tanggal,
      topik: formMateri.topik,
      ringkasan: formMateri.ringkasan,
      unit,
      pembuat: guru,
    })
    setMenyimpan(false)
    if (!hasil.ok) {
      setGalat(true)
      setStatus(hasil.error)
    } else {
      const mt = await fetchMateriEkstra(ekstraId, filterKelas, unit)
      setMateri(mt.data)
      setFormMateri({ tanggal: '', topik: '', ringkasan: '' })
      setGalat(false)
      setStatus('Materi pertemuan tersimpan.')
    }
  }

  const simpanNilai = async () => {
    if (!ekstraId) return
    setMenyimpan(true)
    let gagal = ''
    for (const row of pesertaAktif) {
      const draft = penilaian.get(row.nis) || { nilai: '', keterangan: '' }
      const nilai = parseNilaiPraktek(draft.nilai)
      if (draft.nilai && nilai == null) {
        gagal = `Nilai tidak valid untuk NIS ${row.nis}`
        break
      }
      const hasil = await simpanPenilaianEkstra({
        ekstra_id: ekstraId,
        nis: row.nis,
        nilai_praktek: nilai,
        keterangan: draft.keterangan,
        unit,
      })
      if (!hasil.ok) {
        gagal = hasil.error
        break
      }
    }
    setMenyimpan(false)
    if (gagal) {
      setGalat(true)
      setStatus(gagal)
    } else {
      setGalat(false)
      setStatus('Nilai praktek dan keterangan tersimpan.')
    }
  }

  const siswaBelumDaftar = useMemo(() => {
    if (!kegiatan) return []
    return siswa.filter((s) => !petaPeserta.has(s.nis) && kegiatanCocokGender(kegiatan, s.gender))
  }, [siswa, petaPeserta, kegiatan])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-600 px-4 py-4 text-white shadow-md">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold hover:bg-white/30"
        >
          <ArrowLeft className="size-4" /> Kembali
        </button>
        <div className="text-center">
          <h2 className="text-base font-black">Ekstrakurikuler</h2>
          <p className="text-[11px] text-violet-100">Kelas 4–6 · NIS sebagai identitas peserta</p>
        </div>
        <div className="hidden w-16 sm:block" />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-600">
            Filter kelas
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(kelasTerikatEkstra(currentUser, e.target.value))}
              disabled={rombelWali.length === 1}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold disabled:bg-slate-100"
            >
              {opsiFilterRombel.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {rombelWali.length > 0 ? (
              <span className="mt-1 block text-[10px] font-semibold text-violet-700">
                Wali kelas {rombelWali.join(', ')}
                {rombelWali.length === 1 ? ' · hanya rombel binaan Anda' : ' · pilih rombel binaan'}
              </span>
            ) : bolehFilterSemuaRombelEkstra(currentUser) ? (
              <span className="mt-1 block text-[10px] font-semibold text-violet-700">Pantauan kepala sekolah · semua rombel 4A–6D unit aktif</span>
            ) : null}
          </label>
          <label className="text-xs font-bold text-slate-600 sm:col-span-2">
            Kegiatan ekstra
            <select
              value={ekstraId}
              onChange={(e) => setEkstraId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
            >
              {kegiatanPilihan.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                  {k.wajib ? ' · wajib' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Putra: Sepakbola, Taekwondo, Tahsin, Desain grafis, Kepanduan (wajib). Putri: Tata boga, Desain grafis, Hasta
          karya, Kepanduan (wajib). {siswa.length} siswa dimuat untuk rombel {kunciFilter === 'semua' ? '4A–6D' : kunciFilter} (unit aktif).
        </p>
      </section>

      {status ? (
        <p
          className={`rounded-xl px-4 py-2 text-xs font-semibold ${galat ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}
        >
          {status}
        </p>
      ) : null}

      <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {TAB.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap ${
              tab === item.id ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {memuat ? <p className="text-sm text-slate-500">Memuat data ekstrakurikuler…</p> : null}

      {!memuat && tab === 'peserta' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900">Peserta terdaftar · {kegiatan?.nama || '—'}</h3>
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto text-sm">
              {pesertaAktif.length === 0 ? (
                <li className="text-slate-500">Belum ada peserta.</li>
              ) : (
                pesertaAktif.map((row) => (
                  <li key={row.nis} className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 px-2 py-1.5">
                    <span>
                      <span className="font-bold">{row.nama_siswa}</span>
                      <span className="block text-[10px] text-slate-500">
                        NIS {row.nis} · {row.kelas}
                        {row.wajib ? ' · wajib' : ''}
                      </span>
                    </span>
                    {!row.wajib ? (
                      <button
                        type="button"
                        disabled={menyimpan}
                        onClick={() => void lepasPeserta({ id: row.pesertaId, ekstra_id: ekstraId, nis: row.nis, kelas: row.kelas, wajib: false })}
                        className="text-[11px] font-bold text-red-700"
                      >
                        Lepas
                      </button>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900">Daftarkan siswa</h3>
            <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto text-sm">
              {siswaBelumDaftar.length === 0 ? (
                <li className="text-slate-500">Tidak ada siswa yang bisa didaftarkan untuk kegiatan dan rombel ini.</li>
              ) : null}
              {siswaBelumDaftar.map((row) => (
                <li key={row.nis} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                  <span>
                    {row.nama_siswa}
                    <span className="block text-[10px] text-slate-500">
                      NIS {row.nis} · {row.kelas}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={menyimpan || kegiatan?.wajib}
                    onClick={() => void tambahPeserta(row)}
                    className="rounded-lg bg-violet-600 px-2 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                  >
                    + Daftar
                  </button>
                </li>
              ))}
            </ul>
            {kegiatan?.wajib ? (
              <p className="mt-2 text-[11px] text-violet-800">Kepanduan otomatis untuk semua siswa kelas 4–6 sesuai gender.</p>
            ) : null}
          </section>
        </div>
      )}

      {!memuat && tab === 'absensi' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-bold text-slate-600">
              Tanggal pertemuan
              <input
                type="date"
                value={tanggalAbsen}
                onChange={(e) => setTanggalAbsen(e.target.value)}
                className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              />
            </label>
            <button
              type="button"
              disabled={menyimpan || pesertaAktif.length === 0}
              onClick={() => void simpanAbsensi()}
              className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              <Save className="size-3.5" /> Simpan absensi
            </button>
          </div>
          <table className="mt-4 w-full text-left text-xs">
            <thead>
              <tr className="text-slate-500">
                <th className="border-b p-2">NIS</th>
                <th className="border-b p-2">Nama</th>
                <th className="border-b p-2">Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              {pesertaAktif.map((row) => (
                <tr key={row.nis}>
                  <td className="border-b p-2 tabular-nums">{row.nis}</td>
                  <td className="border-b p-2">{row.nama_siswa}</td>
                  <td className="border-b p-2">
                    <select
                      value={absensi[row.nis] || 'alfa'}
                      onChange={(e) =>
                        setAbsensi((current) => ({ ...current, [row.nis]: e.target.value as StatusAbsensiEkstra }))
                      }
                      className="rounded-lg border border-slate-200 px-2 py-1 font-semibold"
                    >
                      {(['hadir', 'izin', 'sakit', 'alfa'] as StatusAbsensiEkstra[]).map((st) => (
                        <option key={st} value={st}>
                          {labelStatusAbsensi(st)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!memuat && tab === 'materi' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-extrabold">Tambah materi pertemuan</h3>
            <div className="mt-3 space-y-2">
              <input
                type="date"
                value={formMateri.tanggal}
                onChange={(e) => setFormMateri((f) => ({ ...f, tanggal: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Topik / judul materi"
                value={formMateri.topik}
                onChange={(e) => setFormMateri((f) => ({ ...f, topik: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                placeholder="Ringkasan (opsional)"
                rows={3}
                value={formMateri.ringkasan}
                onChange={(e) => setFormMateri((f) => ({ ...f, ringkasan: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={menyimpan}
                onClick={() => void simpanMateriHandler()}
                className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white"
              >
                <Save className="size-3.5" /> Simpan materi
              </button>
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-extrabold">Daftar materi</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {materi.length === 0 ? (
                <li className="text-slate-500">Belum ada materi.</li>
              ) : (
                materi.map((row) => (
                  <li key={row.id} className="rounded-lg border border-slate-100 p-2">
                    <div className="flex justify-between gap-2">
                      <p className="font-bold">
                        {row.tanggal} · {row.topik}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void hapusMateriEkstra(row.id).then(() =>
                            fetchMateriEkstra(ekstraId, filterKelas, unit).then((r) => setMateri(r.data)),
                          )
                        }
                        className="text-red-700"
                        aria-label="Hapus materi"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    {row.ringkasan ? <p className="mt-1 text-xs text-slate-600">{row.ringkasan}</p> : null}
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      )}

      {!memuat && tab === 'nilai' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="mb-2 text-[11px] text-slate-500">
            Nilai praktik dan keterangan perkembangan disimpan bersama di tabel penilaian ekstra.
          </p>
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              disabled={menyimpan}
              onClick={() => void simpanNilai()}
              className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold text-white"
            >
              <Save className="size-3.5" /> Simpan nilai & keterangan
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-slate-500">
                <th className="border-b p-2">NIS</th>
                <th className="border-b p-2">Nama</th>
                <th className="border-b p-2">Nilai (0–100)</th>
                <th className="border-b p-2">Predikat</th>
                <th className="border-b p-2">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {pesertaAktif.map((row) => {
                const draft = penilaian.get(row.nis) || { nilai: '', keterangan: '' }
                const angka = parseNilaiPraktek(draft.nilai)
                return (
                  <tr key={row.nis}>
                    <td className="border-b p-2 tabular-nums align-top">{row.nis}</td>
                    <td className="border-b p-2 align-top">{row.nama_siswa}</td>
                    <td className="border-b p-2 align-top">
                      <input
                        className="w-20 rounded border border-slate-200 px-2 py-1 text-center"
                        value={draft.nilai}
                        onChange={(e) => {
                          const nilai = e.target.value
                          setPenilaian((m) => new Map(m).set(row.nis, { ...draft, nilai }))
                        }}
                      />
                    </td>
                    <td className="border-b p-2 align-top font-bold">{angka != null ? predikatNilaiEkstra(angka) : '—'}</td>
                    <td className="border-b p-2">
                      <textarea
                        rows={2}
                        className="w-full min-w-[12rem] rounded border border-slate-200 px-2 py-1 text-xs"
                        value={draft.keterangan}
                        onChange={(e) =>
                          setPenilaian((m) => new Map(m).set(row.nis, { ...draft, keterangan: e.target.value }))
                        }
                        placeholder="Perkembangan murid dalam kegiatan ini"
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}