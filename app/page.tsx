'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Login } from '@/components/login'
import { EditProfilGuru } from '@/components/edit-profil-guru'
import { TahfidzRekap } from '@/components/tahfidz-rekap'
import { TahfidzForm } from '@/components/tahfidz-form'
import { QiroahForm } from '@/components/qiroah-form'
import { QiroahRekap } from '@/components/qiroah-rekap'
import { QiroahPenilaian } from '@/components/qiroah-penilaian'
import { QiroahPenguji } from '@/components/qiroah-penguji'
import QiroahKoordinator from '@/components/qiroah-koordinator'
import { PusatNotifikasi, RingkasanQiroah, usePusatNotifikasi } from '@/components/pusat-notifikasi'
import TertibPoint from '@/components/tertib-point'
import { DaftarPengumuman } from '@/components/daftar-pengumuman'
import { JurnalPembelajaran } from '@/components/jurnal-pembelajaran'
import { AbsensiPiket } from '@/components/absensi-piket'
import { AbsensiRekap } from '@/components/absensi-rekap'
import AbsensiGuruBantu from '@/components/guru-bantu/AbsensiGuruBantu'
import { PanelRekapAbsensiGuruBantu } from '@/components/guru-bantu/RekapMatriksGuruBantu'
import { SettingSiswaBinaan } from '@/components/setting-siswa-binaan'
import { InputRaporTahfidz } from '@/components/input-rapor-tahfidz'
import { JadwalAsasI } from '@/components/jadwal-asas'
import { PemeriksaPenilaianHq } from '@/components/pemeriksa-penilaian-hq'
import { PortalGuruNav } from '@/components/portal-guru-nav'
import { AbsensiCepatKelas } from '@/components/absensi-cepat-kelas'
import { AbsensiKegiatanKhusus } from '@/components/absensi-kegiatan-khusus'
import { AduanDiteruskanGuru } from '@/components/aduan-diteruskan-guru'
import { HalamanPengaduanGuru } from '@/components/halaman-pengaduan-guru'
import { hasKoordinatorQQRole, hasPengujiRole } from '@/lib/qiroah'
import { tujuanSetelahLogin } from '@/lib/bendahara'
import { ingatTampilanPortal } from '@/lib/kembali-tampilan'
import { isAdminRole, isGuruBantuRole, userDariSesi } from '@/lib/guru-bantu/utils'
import { kunciUserGuru, unitDariAkun } from '@/lib/siswa'
import { adalahPemeriksaHq, muatHakPemeriksaHq } from '@/lib/pemeriksa-hq'
import { pasangPenjagaDrafHq } from '@/lib/antrean-draf-hq'
import { BannerDrafHq } from '@/components/status-draf-hq'
import { muatAktivitasGuruTerbaru, type BarisAktivitasGuru } from '@/lib/aktivitas-guru'
import {
  keteranganJadwal,
  muatAgendaGuru,
  ringkasanPekan,
  type TugasGuru,
} from '@/lib/agenda-guru'
import { todayInputValue } from '@/lib/jurnal'
import {
  BookOpen,
  FileText,
  CalendarCheck2,
  Edit3,
  BarChart2,
  Printer,
  FileCheck,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  CheckCircle2,
  CalendarDays,
  ClipboardCheck,
  Camera,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Settings,
  Users,
  LayoutDashboard,
  GraduationCap,
} from 'lucide-react'

export default function Home() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [editProfil, setEditProfil] = useState(false)
  const [currentView, setCurrentView] = useState<string>('dashboard')
  const [fokusRapor, setFokusRapor] = useState<{ idSiswa: string; asesmen: string } | null>(null)
  const [completedTodos, setCompletedTodos] = useState<string[]>([])
  const [agenda, setAgenda] = useState<{ jadwal: Awaited<ReturnType<typeof muatAgendaGuru>>['jadwal']; tugas: TugasGuru[] }>({
    jadwal: [],
    tugas: [],
  })
  const [agendaSiap, setAgendaSiap] = useState(false)
  const [sesiSiap, setSesiSiap] = useState(false)
  const [aktivitasGuru, setAktivitasGuru] = useState<BarisAktivitasGuru[]>([])
  const [aktivitasSiap, setAktivitasSiap] = useState(false)
  const [hakPemeriksaHq, setHakPemeriksaHq] = useState(false)
  const [fokusPengaduanId, setFokusPengaduanId] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const view = params.get('view')
    if (view) setCurrentView(view)
  }, [])

  useEffect(() => {
    ingatTampilanPortal(currentView)
  }, [currentView])

  useEffect(() => {
    if (!currentUser) return
    return pasangPenjagaDrafHq()
  }, [kunciUserGuru(currentUser)])

  useEffect(() => {
    try {
      const raw = localStorage.getItem('user_session')
      const user = raw ? JSON.parse(raw) : null
      if (user) {
        const tujuan = tujuanSetelahLogin(user)
        if (tujuan !== '/') {
          window.location.replace(tujuan)
          return
        }
        setCurrentUser(user)
      }
    } catch {
      /* sesi yang rusak diabaikan */
    }
    setSesiSiap(true)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem('user_session')
    setCurrentUser(null)
    setCurrentView('dashboard')
    window.location.reload()
  }

  const pusat = usePusatNotifikasi(currentUser, currentView)
  const revisiRapor = pusat.revisiRapor ?? []
  const pengajuanPemeriksaanHq = revisiRapor.filter((item) => item.peran === 'pengajuan')
  const hasilPemeriksaanRapor = revisiRapor.filter((item) => item.peran !== 'pengajuan')
  const pekan = ringkasanPekan()
  const kunciTugas = `portal-guru-todo:${currentUser?.target_id || currentUser?.username || 'guru'}:${todayInputValue()}`

  useEffect(() => {
    if (!currentUser) return
    try {
      const raw = JSON.parse(localStorage.getItem(kunciTugas) || '[]')
      setCompletedTodos(Array.isArray(raw) ? raw.filter((item) => typeof item === 'string') : [])
    } catch {
      setCompletedTodos([])
    }
  }, [kunciTugas, currentUser])

  useEffect(() => {
    if (!currentUser) return
    let batal = false
    setAgendaSiap(false)
    muatAgendaGuru(currentUser).then((hasil) => {
      if (batal) return
      setAgenda(hasil)
      setAgendaSiap(true)
    })
    return () => {
      batal = true
    }
  }, [currentUser])

  useEffect(() => {
    if (!currentUser) {
      setAktivitasGuru([])
      setAktivitasSiap(false)
      return
    }
    let batal = false
    setAktivitasSiap(false)
    muatAktivitasGuruTerbaru(currentUser, 15).then((baris) => {
      if (batal) return
      setAktivitasGuru(baris)
      setAktivitasSiap(true)
    })
    return () => {
      batal = true
    }
  }, [currentUser, currentView])

  useEffect(() => {
    if (!currentUser) {
      setHakPemeriksaHq(false)
      return
    }
    setHakPemeriksaHq(adalahPemeriksaHq(currentUser))
    let batal = false
    muatHakPemeriksaHq(currentUser).then((hasil) => {
      if (!batal) setHakPemeriksaHq(hasil.hak)
    })
    return () => {
      batal = true
    }
  }, [kunciUserGuru(currentUser)])

  const tugasHariIni = useMemo(() => {
    const daftar = [...agenda.tugas]
    if (pusat.penguji.length > 0) {
      const nama = pusat.penguji.slice(0, 3).map((item) => `${item.nama} (${item.kelas})`)
      const sisa = pusat.penguji.length > 3 ? `, dan ${pusat.penguji.length - 3} siswa lain` : ''
      daftar.push({
        id: 'pengajuan-penguji',
        title: 'Pengajuan kenaikan jilid menunggu jadwal',
        detail: `${nama.join(', ')}${sisa} belum ditentukan tanggal dan waktu ujiannya.`,
        tujuan: 'qiroah_penguji',
      })
    }
    if (pusat.pengampuMenunggu.length > 0) {
      const nama = pusat.pengampuMenunggu.slice(0, 3).map((item) => `${item.nama} (${item.kelas})`)
      const sisa = pusat.pengampuMenunggu.length > 3 ? `, dan ${pusat.pengampuMenunggu.length - 3} siswa lain` : ''
      daftar.push({
        id: 'pengajuan-pengampu',
        title: 'Pantau pengajuan kenaikan jilid siswa binaan',
        detail: `${nama.join(', ')}${sisa} masih menunggu verifikasi jadwal dari guru penguji.`,
        tujuan: 'qiroah_menu',
      })
    }
    return daftar
  }, [agenda.tugas, pusat.penguji, pusat.pengampuMenunggu])

  const tandaiTugas = (id: string) => {
    setCompletedTodos((current) => {
      const berikutnya = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      localStorage.setItem(kunciTugas, JSON.stringify(berikutnya))
      return berikutnya
    })
  }

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const initials = String(currentUser?.nama_lengkap || currentUser?.username || 'PG')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0]?.toUpperCase())
    .join('') || 'PG'

  if (!sesiSiap) {
    return <main className="grid min-h-screen place-items-center text-sm text-slate-500">Memeriksa sesi...</main>
  }

  if (!currentUser) {
    return <Login onLoginSuccess={(user) => {
      const tujuan = tujuanSetelahLogin(user)
      if (tujuan !== '/') {
        window.location.assign(tujuan)
        return
      }
      setCurrentUser(user)
    }} />
  }

  const isTahfidz = currentView.startsWith('tahfidz')
  const isQiroah = currentView.startsWith('qiroah')
  const isAbsensi = currentView.startsWith('absensi')
  const canPenguji = hasPengujiRole(currentUser)
  const canKoordinatorQQ = hasKoordinatorQQRole(currentUser)
  const guruBantuUser = userDariSesi(currentUser)
  const bolehAbsensiGuruBantu = isGuruBantuRole(String(currentUser?.role || ''))

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans">
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[#0d9488] font-black text-white shadow">
              PG
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900">Portal Guru</h1>
              <p className="text-[11px] font-medium text-slate-500">
                SD Al Madinah {currentUser.unit && currentUser.unit !== 'Semua Unit' ? currentUser.unit : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-slate-800">
                Ahlan wa Sahlan, {currentUser.nama_lengkap || currentUser.username}
              </p>
              <p className="text-[11px] text-teal-600 font-medium">Semoga hari ini penuh keberkahan.</p>
            </div>
            <div className="flex flex-col items-center gap-0.5">
              <div className="flex size-8 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-800 text-xs">
                {initials}
              </div>
              <button
                type="button"
                onClick={() => setEditProfil(true)}
                className="text-[10px] font-bold text-teal-700 hover:underline"
              >
                Edit Profil
              </button>
            </div>
            <PusatNotifikasi
              semua={pusat.semua}
              belumDibaca={pusat.belumDibaca}
              sudah={pusat.sudah}
              onBuka={(item) => {
                pusat.tandai(item.id)
                if (item.tujuan === 'tahfidz_rapor' && item.idSiswa) {
                  setFokusRapor({ idSiswa: item.idSiswa, asesmen: item.asesmen || '' })
                }
                if (item.tujuan === 'pengaduan') {
                  setFokusPengaduanId(item.idPengaduan || '')
                }
                setCurrentView(item.tujuan)
              }}
              onTandaiSemua={() => pusat.tandaiSemua(pusat.semua.map((item) => item.id))}
            />
            <button
              onClick={handleLogout}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 shadow-sm hover:bg-slate-50 transition"
            >
              Keluar
            </button>
          </div>
        </div>

        <PortalGuruNav currentView={currentView} currentUser={currentUser} />
      </header>

      {editProfil ? (
        <EditProfilGuru user={currentUser} onTutup={() => setEditProfil(false)} onSimpan={setCurrentUser} />
      ) : null}
      <main className={`mx-auto p-4 sm:p-6 space-y-6 ${currentView === 'absensi' || currentView === 'rekap_guru_bantu' || currentView === 'absensi_guru_bantu' || currentView === 'absensi_kegiatan_khusus' ? 'max-w-[96rem]' : currentView === 'jurnal' ? 'max-w-7xl' : 'max-w-6xl'}`}>
        {currentView === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-600 capitalize">{todayLabel}</p>
                <h2 className="text-xl font-black text-slate-900">Dashboard Guru</h2>
                <p className="text-xs text-slate-500">Kelola kegiatan belajar dan perkembangan santri dengan mudah.</p>
              </div>
            </div>

            <BannerDrafHq />
            <JadwalAsasI />

            {/* Grid Card Menu Utama (Termasuk Card Merah Cerah Tertib Point) */}
            <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col self-start rounded-2xl bg-[#059669] p-5 text-left text-white shadow transition hover:shadow-lg">
                <button type="button" onClick={() => setCurrentView('tahfidz_menu')} className="text-left">
                  <div className="flex items-center justify-between pb-6">
                    <div className="rounded-xl bg-white/20 p-2.5">
                      <BookOpen className="size-5" />
                    </div>
                    <ArrowRight className="size-4 opacity-75" />
                  </div>
                  <h3 className="text-sm font-extrabold">Tahfidzul Qur&apos;an</h3>
                  <p className="mt-1 text-[11px] opacity-80">Kelola setoran, hafalan, dan kenaikan hafalan santri</p>
                </button>
                {(pengajuanPemeriksaanHq.length > 0 || hasilPemeriksaanRapor.length > 0) && (
                  <div className="mt-3 space-y-2 rounded-xl bg-black/10 p-2.5">
                    {pengajuanPemeriksaanHq.length > 0 && (
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wide">
                          Rapor HQ putri menunggu pemeriksaan
                        </p>
                        <ul className="mt-1.5 space-y-1.5">
                          {pengajuanPemeriksaanHq.slice(0, 3).map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  pusat.tandai(item.id)
                                  setCurrentView('tahfidz_pemeriksa_hq')
                                }}
                                className="w-full text-left text-[11px] leading-4 hover:underline"
                              >
                                <span className="font-bold">{item.nama}</span> · {item.kelas}
                                {item.penulis ? <span className="block opacity-80">{item.penulis}</span> : null}
                                <span className="line-clamp-2 block opacity-90">{item.catatan}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                        {pengajuanPemeriksaanHq.length > 3 && (
                          <p className="mt-1 text-[10px] font-bold">+{pengajuanPemeriksaanHq.length - 3} siswa lain</p>
                        )}
                      </div>
                    )}
                    {hasilPemeriksaanRapor.length > 0 && (
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wide">Hasil pemeriksaan rapor HQ</p>
                        <ul className="mt-1.5 space-y-1.5">
                          {hasilPemeriksaanRapor.slice(0, 3).map((item) => (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  pusat.tandai(item.id)
                                  setFokusRapor({ idSiswa: item.idSiswa, asesmen: item.asesmen })
                                  setCurrentView('tahfidz_rapor')
                                }}
                                className="w-full text-left text-[11px] leading-4 hover:underline"
                              >
                                <span className="font-bold">{item.nama}</span> · {item.kelas}
                                {item.penulis ? <span className="block opacity-80">{item.penulis}</span> : null}
                                <span className="line-clamp-2 block opacity-90">{item.catatan}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                        {hasilPemeriksaanRapor.length > 3 && (
                          <p className="mt-1 text-[10px] font-bold">+{hasilPemeriksaanRapor.length - 3} siswa lain</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <RingkasanQiroah
                onOpen={() => setCurrentView('qiroah_menu')}
                onJadwalkan={() => setCurrentView('qiroah_penguji')}
                penguji={pusat.penguji}
                pengampu={pusat.pengampu}
                pengampuMenunggu={pusat.pengampuMenunggu}
                pengampuSelesai={pusat.pengampuSelesai}
              />

              <button
                onClick={() => setCurrentView('jurnal')}
                className="rounded-2xl bg-[#eab308] p-5 text-left text-white shadow transition hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between pb-6">
                  <div className="rounded-xl bg-white/20 p-2.5">
                    <FileText className="size-5" />
                  </div>
                  <ArrowRight className="size-4 opacity-75" />
                </div>
                <h3 className="text-sm font-extrabold">Jurnal Pembelajaran</h3>
                <p className="mt-1 text-[11px] opacity-80">Catat materi, kegiatan, dan evaluasi pembelajaran</p>
              </button>

              <button
                onClick={() => setCurrentView('absensi_menu')}
                className="rounded-2xl bg-[#334155] p-5 text-left text-white shadow transition hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between pb-6">
                  <div className="rounded-xl bg-white/20 p-2.5">
                    <CalendarCheck2 className="size-5" />
                  </div>
                  <ArrowRight className="size-4 opacity-75" />
                </div>
                <h3 className="text-sm font-extrabold">Absensi</h3>
                <p className="mt-1 text-[11px] opacity-80">Absensi siswa, piket, guru bantu, dan kegiatan khusus</p>
              </button>

              {/* CARD TERTIB POINT WARNA MERAH CERAH */}
              <button
                onClick={() => setCurrentView('tertib_point')}
                className="rounded-2xl bg-red-500 p-5 text-left text-white shadow transition hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between pb-6">
                  <div className="rounded-xl bg-white/20 p-2.5">
                    <ShieldAlert className="size-5" />
                  </div>
                  <ArrowRight className="size-4 opacity-75" />
                </div>
                <h3 className="text-sm font-extrabold">Tertib Point</h3>
                <p className="mt-1 text-[11px] opacity-80">Catat kontribusi dan pelanggaran disiplin santri</p>
              </button>

              <button
                type="button"
                onClick={() => window.location.assign('/rapor-kurmer')}
                className="rounded-2xl bg-[#4f46e5] p-5 text-left text-white shadow transition hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-center justify-between pb-6">
                  <div className="rounded-xl bg-white/20 p-2.5">
                    <GraduationCap className="size-5" />
                  </div>
                  <ArrowRight className="size-4 opacity-75" />
                </div>
                <h3 className="text-sm font-extrabold">Rapor Kurmer</h3>
                <p className="mt-1 text-[11px] opacity-80">Input TP, ledger nilai, dan cetak rapor Kurikulum Merdeka</p>
              </button>
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Prioritas hari ini</p>
                  <h3 className="mt-1 text-sm font-extrabold text-slate-900">To Do List Guru</h3>
                </div>
                <ClipboardList className="size-5 text-emerald-600" />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {!agendaSiap && tugasHariIni.length === 0 ? (
                  <p className="text-sm text-slate-500">Memuat tugas guru...</p>
                ) : tugasHariIni.length === 0 ? (
                  <p className="text-sm text-slate-500">Tidak ada tugas yang menunggu untuk hari ini.</p>
                ) : (
                  tugasHariIni.map((todo) => {
                    const completed = completedTodos.includes(todo.id)
                    return (
                      <div
                        key={todo.id}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                          completed
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : 'border-slate-100 bg-slate-50/60'
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={completed}
                          aria-label={completed ? 'Tandai belum selesai' : 'Tandai selesai'}
                          onClick={() => tandaiTugas(todo.id)}
                          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${
                            completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <CheckCircle2 className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCurrentView(todo.tujuan)}
                          className="min-w-0 text-left"
                        >
                          <span className={`block text-sm font-bold ${completed ? 'text-emerald-800 line-through' : 'text-slate-800'}`}>
                            {todo.title}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-slate-500">{todo.detail}</span>
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </section>

            <div className="grid gap-6 grid-cols-1 lg:grid-cols-[1.4fr_0.9fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-extrabold text-slate-900">Jadwal Mengajar Hari Ini</h3>
                  <CalendarDays className="size-5 text-emerald-600" />
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                  {pekan.map((day) => (
                    <div
                      key={day.day}
                      className={`rounded-lg px-2 py-2 text-center ${
                        day.aktif
                          ? 'bg-emerald-100 text-emerald-800'
                          : day.lessons === 0
                            ? 'bg-slate-50 text-slate-400'
                            : 'bg-slate-50 text-slate-600'
                      }`}
                    >
                      <p className="text-[11px] font-bold">{day.day}</p>
                      <p className="mt-0.5 text-[10px]">{day.lessons ? `${day.lessons} JP` : 'Libur'}</p>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 text-xs">
                  {!agendaSiap ? (
                    <p className="text-sm text-slate-500">Memuat jadwal dari jurnal pembelajaran...</p>
                  ) : agenda.jadwal.length === 0 ? (
                    <p className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-500">
                      Belum ada materi pokok yang tercatat di jurnal pembelajaran untuk kelas binaan hari ini.
                    </p>
                  ) : (
                    agenda.jadwal.map((item) => (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                          item.status === 'Berlangsung'
                            ? 'bg-emerald-50 border-emerald-100'
                            : 'bg-slate-50 border-slate-100'
                        }`}
                      >
                        <div>
                          <span className="font-bold text-slate-800">{item.time}</span>
                          <p className="text-slate-500 font-medium">{keteranganJadwal(item)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                              item.status === 'Berlangsung'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {item.status}
                          </span>
                          {item.status !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => setCurrentView('jurnal')}
                              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200"
                            >
                              <Plus className="size-3" /> Isi Jurnal
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <AbsensiCepatKelas
                currentUser={currentUser}
                penyegar={currentView === 'dashboard' ? 'dashboard' : currentView}
                onBukaAbsensi={() => setCurrentView('absensi')}
              />

              <AduanDiteruskanGuru currentUser={currentUser} />
            </div>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Pengumuman penting</p>
                  <h3 className="mt-1 text-sm font-extrabold text-slate-900">Kalender Pendidikan</h3>
                </div>
                <CalendarDays className="size-5 text-emerald-600" />
              </div>
              <DaftarPengumuman />
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 p-5">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Aktivitas Anda</p>
                  <h3 className="mt-1 text-sm font-extrabold text-slate-900">Riwayat Input Terakhir</h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Nama / Kelas</th>
                      <th className="px-5 py-3 font-semibold">Aktivitas</th>
                      <th className="px-5 py-3 font-semibold">Modul</th>
                      <th className="px-5 py-3 font-semibold">Waktu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {!aktivitasSiap ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                          Memuat riwayat aktivitas Anda…
                        </td>
                      </tr>
                    ) : aktivitasGuru.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                          Belum ada input tercatat untuk akun Anda.
                        </td>
                      </tr>
                    ) : (
                      aktivitasGuru.map((item) => (
                        <tr key={item.id} className="hover:bg-emerald-50/40">
                          <td className="px-5 py-4 font-semibold text-slate-800">{item.student}</td>
                          <td className="px-5 py-4 text-slate-600">{item.activity}</td>
                          <td className="px-5 py-4">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                              {item.type}
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">{item.time}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {currentView === 'pengaduan' && (
          <HalamanPengaduanGuru
            currentUser={currentUser}
            fokusId={fokusPengaduanId}
            onKembali={() => {
              setFokusPengaduanId('')
              setCurrentView('dashboard')
            }}
          />
        )}

        {/* RENDER HALAMAN TERTIB POINT */}
        {currentView === 'tertib_point' && (
          <div>
            <button
              onClick={() => setCurrentView('dashboard')}
              className="mb-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300 transition"
            >
              <ArrowLeft className="size-4" /> Kembali ke Dashboard
            </button>
            <TertibPoint currentUser={currentUser} />
          </div>
        )}

        {currentView === 'tahfidz_menu' && (
          <div className="mx-auto max-w-2xl space-y-4 pt-4">
            <div className="flex items-center justify-between rounded-2xl bg-[#2563eb] px-6 py-4 text-white shadow-md">
              <button
                onClick={() => setCurrentView('dashboard')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold hover:bg-white/30 transition"
              >
                <ArrowLeft className="size-4" /> Kembali
              </button>
              <h2 className="text-base font-black tracking-wide">Menu Tahfidz</h2>
              <div className="w-16" />
            </div>

            <button
              onClick={() => setCurrentView('tahfidz_setoran')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#047857] transition"
            >
              <Edit3 className="size-5" /> Setoran Baru
            </button>

            <button
              onClick={() => setCurrentView('tahfidz_rekap')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0284c7] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#0369a1] transition"
            >
              <BarChart2 className="size-5" /> Rekap Laporan
            </button>

            <button
              onClick={() => setCurrentView('tahfidz_cetak')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#eab308] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#ca8a04] transition"
            >
              <Printer className="size-5" /> Cetak Kartu
            </button>

            <button
              onClick={() => setCurrentView('tahfidz_rapor')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2563eb] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#1d4ed8] transition"
            >
              <FileCheck className="size-5" /> Input Rapor
            </button>

            {hakPemeriksaHq ? (
              <button
                onClick={() => setCurrentView('tahfidz_pemeriksa_hq')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#6d28d9] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#5b21b6] transition"
              >
                <ShieldCheck className="size-5" /> Pemeriksa Penilaian HQ
              </button>
            ) : null}

            <button
              onClick={() => setCurrentView('tahfidz_setting')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#334155] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#1e293b] transition"
            >
              <Settings className="size-5" /> Setting
            </button>
          </div>
        )}

        {currentView === 'tahfidz_setoran' && (
          <TahfidzForm onBack={() => setCurrentView('tahfidz_menu')} currentUser={currentUser} />
        )}

        {currentView === 'tahfidz_setting' && (
          <SettingSiswaBinaan
            onBack={() => setCurrentView('tahfidz_menu')}
            currentUser={currentUser}
            warna="tahfidz"
          />
        )}

        {currentView === 'tahfidz_rekap' && (
          <TahfidzRekap onBack={() => setCurrentView('tahfidz_menu')} currentUser={currentUser} />
        )}

        {currentView === 'tahfidz_cetak' && (
          <PlaceholderModule
            title="Cetak Kartu Hafalan"
            description="Fitur cetak kartu hafalan akan dihubungkan pada tahap berikutnya."
            onBack={() => setCurrentView('tahfidz_menu')}
            backLabel="Kembali ke Menu Tahfidz"
          />
        )}

        {currentView === 'tahfidz_rapor' && (
          <InputRaporTahfidz
            currentUser={currentUser}
            fokus={fokusRapor}
            onBack={() => {
              setFokusRapor(null)
              setCurrentView('tahfidz_menu')
            }}
          />
        )}

        {currentView === 'tahfidz_pemeriksa_hq' && (
          <PemeriksaPenilaianHq onBack={() => setCurrentView('tahfidz_menu')} currentUser={currentUser} />
        )}

        {currentView === 'jurnal' && (
          <JurnalPembelajaran onBack={() => setCurrentView('dashboard')} currentUser={currentUser} />
        )}

        {currentView === 'absensi_menu' && (
          <div className="mx-auto max-w-2xl space-y-4 pt-4">
            <div className="flex items-center justify-between rounded-2xl bg-[#334155] px-6 py-4 text-white shadow-md">
              <button
                onClick={() => setCurrentView('dashboard')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold hover:bg-white/30 transition"
              >
                <ArrowLeft className="size-4" /> Kembali
              </button>
              <h2 className="text-base font-black tracking-wide">Menu Absensi</h2>
              <div className="w-16" />
            </div>

            <button
              onClick={() => setCurrentView('absensi')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#047857] transition"
            >
              <ClipboardCheck className="size-5" /> Absensi Siswa
            </button>

            <button
              onClick={() => setCurrentView('absensi_piket')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1d4ed8] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#1e40af] transition"
            >
              <ClipboardCheck className="size-5" /> Absensi Piket
            </button>

            <button
              onClick={() => setCurrentView('absensi_kegiatan_khusus')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0369a1] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#075985] transition"
            >
              <Camera className="size-5" /> Absensi Kegiatan Khusus
            </button>

            {bolehAbsensiGuruBantu ? (
              <button
                onClick={() => setCurrentView('absensi_guru_bantu')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f766e] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#115e59] transition"
              >
                <Users className="size-5" /> Absensi Guru Bantu
              </button>
            ) : null}

            {bolehAbsensiGuruBantu && isAdminRole(String(currentUser?.role || '')) ? (
              <button
                onClick={() => setCurrentView('rekap_guru_bantu')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#143d32] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#0f2e26] transition"
              >
                <BarChart2 className="size-5" /> Rekap Absensi Guru Bantu Bulanan
              </button>
            ) : null}
          </div>
        )}

        {currentView === 'absensi_piket' && (
          <AbsensiPiket onBack={() => setCurrentView('absensi_menu')} currentUser={currentUser} />
        )}

        {currentView === 'absensi_kegiatan_khusus' && (
          <AbsensiKegiatanKhusus
            user={currentUser}
            onBack={() => setCurrentView('absensi_menu')}
          />
        )}

        {currentView === 'absensi' && (
          <AbsensiRekap
            onBack={() => setCurrentView('absensi_menu')}
            currentUser={currentUser}
            backLabel="Kembali ke Menu Absensi"
          />
        )}

        {currentView === 'rekap_guru_bantu' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setCurrentView('absensi_menu')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300 transition"
            >
              <ArrowLeft className="size-4" /> Kembali ke Menu Absensi
            </button>
            {!bolehAbsensiGuruBantu || !isAdminRole(String(currentUser?.role || '')) ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Rekap absensi guru bantu hanya untuk admin guru bantu.
              </p>
            ) : (
              <PanelRekapAbsensiGuruBantu unit={unitDariAkun(currentUser)} />
            )}
          </div>
        )}

        {currentView === 'absensi_guru_bantu' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setCurrentView('absensi_menu')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-300 transition"
            >
              <ArrowLeft className="size-4" /> Kembali ke Menu Absensi
            </button>
            {!bolehAbsensiGuruBantu ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Menu Absensi Guru Bantu hanya untuk akun dengan peran Guru Bantu.
              </p>
            ) : guruBantuUser ? (
              <AbsensiGuruBantu user={guruBantuUser} isAdmin={isAdminRole(guruBantuUser.role)} />
            ) : (
              <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                Sesi login tidak valid. Silakan masuk kembali.
              </p>
            )}
          </div>
        )}

        {currentView === 'pengumuman' && (
          <PlaceholderModule
            title="Pengumuman Penting"
            description="Kalender pendidikan tahun pelajaran 2026/2027."
            onBack={() => setCurrentView('dashboard')}
          >
            <DaftarPengumuman ringkas />
          </PlaceholderModule>
        )}

        {currentView === 'qiroah_menu' && (
          <div className="mx-auto max-w-2xl space-y-4 pt-4">
            <div className="flex items-center justify-between rounded-2xl bg-[#0284c7] px-6 py-4 text-white shadow-md">
              <button
                onClick={() => setCurrentView('dashboard')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/20 px-4 py-2 text-xs font-bold hover:bg-white/30 transition"
              >
                <ArrowLeft className="size-4" /> Kembali
              </button>
              <h2 className="text-base font-black tracking-wide">Menu Qiroah</h2>
              <div className="w-16" />
            </div>

            <button
              onClick={() => setCurrentView('qiroah_setoran')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#047857] transition"
            >
              <Edit3 className="size-5" /> Setoran Qiroah
            </button>

            <button
              onClick={() => setCurrentView('qiroah_rekap')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0284c7] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#0369a1] transition"
            >
              <BarChart2 className="size-5" /> Laporan Perkembangan
            </button>

            <button
              onClick={() => setCurrentView('qiroah_penilaian')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#eab308] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#ca8a04] transition"
            >
              <ClipboardList className="size-5" /> Penilaian Tugas Rumah
            </button>

            <button
              onClick={() => setCurrentView('qiroah_setting')}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#334155] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#1e293b] transition"
            >
              <Settings className="size-5" /> Setting
            </button>

            {canPenguji && (
              <button
                onClick={() => setCurrentView('qiroah_penguji')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1b4332] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#16382a] transition"
              >
                <FileCheck className="size-5" /> Menu Penguji
                {pusat.penguji.length > 0 && (
                  <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-900">
                    {pusat.penguji.length}
                  </span>
                )}
              </button>
            )}

            {canKoordinatorQQ && (
              <button
                onClick={() => setCurrentView('qiroah_koordinator')}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0f4c5c] py-4 text-sm font-extrabold text-white shadow-md hover:bg-[#0c3d49] transition"
              >
                <LayoutDashboard className="size-5" /> Koordinator QQ
              </button>
            )}
          </div>
        )}

        {currentView === 'qiroah_setoran' && (
          <QiroahForm onBack={() => setCurrentView('qiroah_menu')} currentUser={currentUser} />
        )}

        {currentView === 'qiroah_setting' && (
          <SettingSiswaBinaan
            onBack={() => setCurrentView('qiroah_menu')}
            currentUser={currentUser}
            warna="qiroah"
          />
        )}

        {currentView === 'qiroah_rekap' && (
          <QiroahRekap onBack={() => setCurrentView('qiroah_menu')} currentUser={currentUser} />
        )}

        {currentView === 'qiroah_penilaian' && (
          <QiroahPenilaian onBack={() => setCurrentView('qiroah_menu')} currentUser={currentUser} />
        )}

        {currentView === 'qiroah_penguji' && (
          <QiroahPenguji onBack={() => setCurrentView('qiroah_menu')} currentUser={currentUser} />
        )}

        {currentView === 'qiroah_koordinator' && (
          <QiroahKoordinator onBack={() => setCurrentView('qiroah_menu')} currentUser={currentUser} />
        )}
      </main>
    </div>
  )
}

function PlaceholderModule({
  title,
  description,
  onBack,
  backLabel = 'Kembali ke Dashboard',
  children,
}: {
  title: string
  description: string
  onBack: () => void
  backLabel?: string
  children?: ReactNode
}) {
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-white hover:bg-amber-600"
      >
        <ArrowLeft className="size-4" /> {backLabel}
      </button>
      <h2 className="text-xl font-extrabold text-slate-900 mb-2">{title}</h2>
      <p className="text-sm text-slate-500 mb-4">{description}</p>
      {children}
    </div>
  )
}