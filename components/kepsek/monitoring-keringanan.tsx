'use client'

import { useEffect, useMemo, useState } from 'react'
import { PhoneCall, RefreshCw, ScrollText } from 'lucide-react'
import { ModalFollowUpPengajuanKegiatan } from '@/components/kepsek/modal-follow-up-pengajuan-kegiatan'
import { SuratRekomendasiKeringanan } from '@/components/kepsek/surat-rekomendasi-keringanan'
import { susunFollowUpPengajuanKegiatan } from '@/lib/kepsek-follow-up-pengajuan-kegiatan'
import type { SiswaTunggakan } from '@/lib/keuangan-tipe'
import { headerSesiPortal } from '@/lib/sesi-portal'
import {
  formatWaktuKeringanan,
  jenisKegiatanCocokFilter,
  labelJenisKegiatanPengajuan,
  labelStatusPengajuanKeringanan,
  muatPengajuanUnit,
  opsiFilterKegiatanDariData,
  pengajuanIsianFormWaliAd,
  pengajuanPengambilanRaporAsas,
  putuskanPengajuan,
  teksBagianPengambilanRapor,
  rupiahKeringanan,
  teksAlasanAdministrasiBelumSelesai,
  teksNominalCicilanPascaAsas,
  teksPelunasanPengajuan,
  type PengajuanKeringanan,
  type StatusPengajuanKeringanan,
} from '@/lib/pengajuan-keringanan'

function bandingKelas(a: string, b: string) {
  return a.localeCompare(b, 'id', { numeric: true, sensitivity: 'base' })
}

function kelasStatus(status: StatusPengajuanKeringanan) {
  if (status === 'disetujui') return 'bg-green-600 text-white'
  if (status === 'ditolak') return 'bg-red-600 text-white'
  return 'bg-yellow-400 text-yellow-950'
}

function BarisIsianForm({ huruf, judul, isi, paksa }: { huruf: string; judul: string; isi: string; paksa?: boolean }) {
  const teks = isi.trim()
  if (!teks && !paksa) return null
  return (
    <div className="mt-2 first:mt-0">
      <p className="text-[10px] font-extrabold uppercase tracking-wide text-sky-900">
        {huruf}. {judul}
      </p>
      <p className="mt-0.5 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-800">{teks || '—'}</p>
    </div>
  )
}

function KolomKesanggupanPengajuan({ item }: { item: PengajuanKeringanan }) {
  const formAd = pengajuanIsianFormWaliAd(item)
  const pengambilanRapor = pengajuanPengambilanRaporAsas(item)
  const kegiatan = labelJenisKegiatanPengajuan(item.jenisKegiatan)

  if (pengambilanRapor) {
    const bagian = teksBagianPengambilanRapor(item)
    return (
      <div className="space-y-0.5">
        {kegiatan ? (
          <p className="mb-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-950">{kegiatan}</p>
        ) : null}
        <BarisIsianForm huruf="A" judul="Nama wali murid dan nomor WhatsApp aktif" isi={bagian.identitas} paksa />
        <BarisIsianForm huruf="B" judul="Alasan belum dapat menyelesaikan administrasi" isi={bagian.alasan} paksa />
        <BarisIsianForm huruf="C" judul="Nominal cicilan setelah ASAS hingga pengisian formulir" isi={bagian.cicilan} paksa />
        <BarisIsianForm huruf="D" judul="Rencana penyelesaian sisa kewajiban" isi={bagian.rencana} paksa />
        {item.catatanKeputusan ? (
          <p className="mt-2 text-[11px] text-rose-800">
            <span className="font-bold">Catatan kepsek:</span> {item.catatanKeputusan}
          </p>
        ) : null}
      </div>
    )
  }

  if (formAd && !/mengikuti\s+asas\b|mengikuti\s+asat\b/i.test(item.jenisKegiatan)) {
    const namaWali = item.namaWaliMurid.trim()
    const wa = item.noWaAktif.trim()
    const identitasWali =
      namaWali && wa ? `${namaWali} · WhatsApp ${wa}` : namaWali ? `${namaWali}` : wa ? `WhatsApp ${wa}` : ''
    const alasan = teksAlasanAdministrasiBelumSelesai(item)
    const cicilan = teksNominalCicilanPascaAsas(item)
    const rencana = item.rencanaPenyelesaian.trim()

    return (
      <div className="space-y-0.5">
        {kegiatan ? (
          <p className="mb-1 rounded-lg bg-sky-50 px-2 py-1 text-[11px] font-extrabold text-sky-950">{kegiatan}</p>
        ) : null}
        <BarisIsianForm huruf="A" judul="Identitas wali murid" isi={identitasWali} />
        <BarisIsianForm huruf="B" judul="Alasan belum menyelesaikan administrasi" isi={alasan} />
        <BarisIsianForm huruf="C" judul="Nominal cicilan setelah ASAS" isi={cicilan} />
        <BarisIsianForm huruf="D" judul="Rencana penyelesaian sisa kewajiban" isi={rencana} />
        {item.catatanKeputusan ? (
          <p className="mt-2 text-[11px] text-rose-800">
            <span className="font-bold">Catatan kepsek:</span> {item.catatanKeputusan}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-1 text-[11px] leading-relaxed text-slate-700">
      {kegiatan ? <p className="font-extrabold text-slate-900">{kegiatan}</p> : null}
      <p>
        <span className="font-bold text-slate-800">Kesanggupan pelunasan:</span> {teksPelunasanPengajuan(item)}
      </p>
      {teksAlasanAdministrasiBelumSelesai(item) ? (
        <p>
          <span className="font-bold text-slate-800">Alasan:</span> {teksAlasanAdministrasiBelumSelesai(item)}
        </p>
      ) : null}
      <p className="font-semibold text-slate-600">
        Target pelunasan: {formatWaktuKeringanan(item.tanggalRencanaLunas) || '—'}
      </p>
      {item.catatanKeputusan ? <p className="text-rose-800">Catatan: {item.catatanKeputusan}</p> : null}
    </div>
  )
}

export function MonitoringPengajuanKeringanan({ unit }: { unit: string }) {
  const [data, setData] = useState<PengajuanKeringanan[]>([])
  const [memuat, setMemuat] = useState(true)
  const [galat, setGalat] = useState('')
  const [saring, setSaring] = useState<'semua' | StatusPengajuanKeringanan>('semua')
  const [kelas, setKelas] = useState('semua')
  const [kegiatan, setKegiatan] = useState('semua')
  const [pengajuanLengkap, setPengajuanLengkap] = useState(false)
  const [aksi, setAksi] = useState<{ id: string; jenis: 'setuju' | 'tolak' } | null>(null)
  const [catatan, setCatatan] = useState('')
  const [menyimpan, setMenyimpan] = useState(false)
  const [surat, setSurat] = useState<PengajuanKeringanan | null>(null)
  const [nisRiwayat, setNisRiwayat] = useState<string | null>(null)
  const [siswaTagihan, setSiswaTagihan] = useState<SiswaTunggakan[]>([])
  const [lunasPengambilanRaporAsas, setLunasPengambilanRaporAsas] = useState<Map<string, boolean>>(new Map())
  const [galatTunggakan, setGalatTunggakan] = useState('')
  const [memuatTunggakan, setMemuatTunggakan] = useState(false)
  const [modalFollowUp, setModalFollowUp] = useState(false)

  const muatTunggakan = () => {
    if (!unit) {
      setSiswaTagihan([])
      return Promise.resolve()
    }
    setMemuatTunggakan(true)
    setGalatTunggakan('')
    const params = new URLSearchParams({ unit })
  const header = headerSesiPortal()
    return Promise.all([
      fetch(`/api/kepsek/keuangan?${params}`, { headers: header, cache: 'no-store' }),
      fetch(`/api/kepsek/keuangan/syarat-pengambilan-rapor-asas?${params}`, { headers: header, cache: 'no-store' }),
    ])
      .then(async ([responKeuangan, responSyarat]) => {
        const jsonKeuangan = (await responKeuangan.json()) as { pesan?: string; siswa?: SiswaTunggakan[] }
        const jsonSyarat = (await responSyarat.json()) as { pesan?: string; siswa?: { nis: string; lunas: boolean }[] }
        if (!responKeuangan.ok) throw new Error(jsonKeuangan.pesan || 'Data tunggakan belum dapat dimuat.')
        setSiswaTagihan(Array.isArray(jsonKeuangan.siswa) ? jsonKeuangan.siswa : [])
        if (!responSyarat.ok) {
          setLunasPengambilanRaporAsas(new Map())
        } else {
          const peta = new Map<string, boolean>()
          for (const baris of jsonSyarat.siswa || []) {
            const nis = String(baris.nis || '').trim()
            if (!nis) continue
            const digit = nis.replace(/\D/g, '')
            peta.set(digit || nis, Boolean(baris.lunas))
          }
          setLunasPengambilanRaporAsas(peta)
        }
      })
      .catch((error: Error) => {
        setSiswaTagihan([])
        setLunasPengambilanRaporAsas(new Map())
        setGalatTunggakan(error.message || 'Data tunggakan belum dapat dimuat.')
      })
      .finally(() => setMemuatTunggakan(false))
  }

  const muat = (diam = false) => {
    if (!unit) {
      setData([])
      setSiswaTagihan([])
      setMemuat(false)
      return
    }
    if (!diam) setMemuat(true)
    setGalat('')
    muatPengajuanUnit(unit)
      .then(setData)
      .catch((error: Error) => {
        setData([])
        setGalat(error.message || 'Daftar pengajuan belum dapat dimuat.')
      })
      .finally(() => setMemuat(false))
    if (!diam) void muatTunggakan()
  }

  useEffect(() => {
    setKelas('semua')
    setKegiatan('semua')
    muat()
    const pengulangan = window.setInterval(() => muat(true), 20000)
    return () => window.clearInterval(pengulangan)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unit])

  const daftarKelas = useMemo(() => {
    return [...new Set(data.map((item) => item.kelas.trim()).filter(Boolean))].sort(bandingKelas)
  }, [data])

  const menurutKelas = useMemo(() => {
    if (kelas === 'semua') return data
    return data.filter((item) => item.kelas.trim() === kelas)
  }, [data, kelas])

  const daftarKegiatan = useMemo(() => opsiFilterKegiatanDariData(data), [data])

  const menurutKegiatan = useMemo(() => {
    if (kegiatan === 'semua') return menurutKelas
    return menurutKelas.filter((item) => jenisKegiatanCocokFilter(item.jenisKegiatan, kegiatan))
  }, [menurutKelas, kegiatan])

  const tampil = useMemo(() => {
    return menurutKegiatan
      .filter((item) => saring === 'semua' || item.statusPersetujuan === saring)
      .slice()
      .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada))
  }, [menurutKegiatan, saring])
  const BATAS_PENGAJUAN = 10
  const daftarTabel = pengajuanLengkap ? tampil : tampil.slice(0, BATAS_PENGAJUAN)

  const ringkas = useMemo(() => {
    const hitung = (status: StatusPengajuanKeringanan) =>
      menurutKegiatan.filter((item) => item.statusPersetujuan === status).length
    return {
      total: menurutKegiatan.length,
      pending: hitung('menunggu_persetujuan'),
      disetujui: hitung('disetujui'),
      ditolak: hitung('ditolak'),
    }
  }, [menurutKegiatan])

  const followUp = useMemo(
    () =>
      susunFollowUpPengajuanKegiatan({
        siswaMenunggak: siswaTagihan,
        pengajuan: data,
        kelas,
        kegiatan,
        lunasPengambilanRaporAsas,
      }),
    [siswaTagihan, data, kelas, kegiatan, lunasPengambilanRaporAsas],
  )

  const putuskan = async (item: PengajuanKeringanan, status: 'disetujui' | 'ditolak') => {
    setMenyimpan(true)
    setGalat('')
    try {
      const hasil = await putuskanPengajuan(item.id, status, status === 'ditolak' ? catatan : '')
      setAksi(null)
      setCatatan('')
      if (hasil.statusPersetujuan === 'disetujui') setSurat(hasil)
      muat(true)
    } catch (error) {
      setGalat(error instanceof Error ? error.message : 'Keputusan belum dapat disimpan.')
    } finally {
      setMenyimpan(false)
    }
  }

  return (
    <>
      <section id="pengajuan-keringanan" className="no-print scroll-mt-28 space-y-3 rounded-2xl border border-sky-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sky-950">
              <ScrollText className="size-4" />
              <h2 className="text-sm font-extrabold">Pengajuan Mengikuti Kegiatan Sekolah</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Total {ringkas.total} pengajuan
              {kelas === 'semua' ? '' : ` kelas ${kelas}`}
              {kegiatan === 'semua' ? '' : ` · ${labelJenisKegiatanPengajuan(kegiatan) || kegiatan}`} ({ringkas.pending}{' '}
              pending, {ringkas.disetujui} disetujui, {ringkas.ditolak} ditolak)
            </p>
          </div>
          <button
            type="button"
            onClick={() => muat()}
            disabled={memuat}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-sky-950 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`size-3.5 ${memuat ? 'animate-spin' : ''}`} /> Muat ulang
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
            Kelas
            <select
              value={kelas}
              onChange={(event) => {
                setKelas(event.target.value)
                setPengajuanLengkap(false)
              }}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-950"
            >
              <option value="semua">Semua Kelas</option>
              {daftarKelas.map((nama) => (
                <option key={nama} value={nama}>
                  {nama}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-600">
            Kegiatan
            <select
              value={kegiatan}
              onChange={(event) => {
                setKegiatan(event.target.value)
                setPengajuanLengkap(false)
              }}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-950"
            >
              <option value="semua">Semua</option>
              {daftarKegiatan.map((nama) => (
                <option key={nama} value={nama}>
                  {labelJenisKegiatanPengajuan(nama) || nama}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setModalFollowUp(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-400 bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-amber-950 shadow-sm hover:bg-amber-100"
          >
            <PhoneCall className="size-3.5 shrink-0" aria-hidden="true" />
            Follow-up wali
            <span className="rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
              {followUp.belumMengajukan.length} belum ajukan
            </span>
            <span className="rounded-full bg-yellow-300 px-1.5 py-0.5 text-[10px] font-bold text-yellow-950">
              {followUp.menungguPersetujuan.length} menunggu
            </span>
          </button>
          <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['semua', 'Semua'],
              ['menunggu_persetujuan', 'Menunggu'],
              ['disetujui', 'Disetujui'],
              ['ditolak', 'Ditolak'],
            ] as const
          ).map(([nilai, label]) => (
            <button
              key={nilai}
              type="button"
              onClick={() => setSaring(nilai)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${saring === nilai ? 'bg-sky-900 text-white' : 'bg-slate-100 text-slate-600'}`}
            >
              {label}
            </button>
          ))}
          </div>
        </div>
        <p className="text-[10px] font-medium text-slate-500">
          Follow-up: siswa menunggak (rekap unit) untuk {followUp.labelKegiatan}
          {kelas === 'semua' ? '' : ` · kelas ${kelas}`}
          {galatTunggakan ? ` · ${galatTunggakan}` : ''}
        </p>

        {galat ? <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{galat}</p> : null}
        {memuat && data.length === 0 ? <p className="text-sm text-slate-500">Memuat pengajuan mengikuti kegiatan sekolah...</p> : null}
        {!memuat && tampil.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada pengajuan mengikuti kegiatan sekolah pada saringan ini.</p>
        ) : null}

        {tampil.length > 0 ? (
          <>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-[760px] w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-bold">Siswa</th>
                  <th className="px-3 py-2 font-bold">Tunggakan</th>
                  <th className="px-3 py-2 font-bold">Kesanggupan &amp; target</th>
                  <th className="px-3 py-2 font-bold">Status</th>
                  <th className="px-3 py-2 font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {daftarTabel.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 align-top">
                    <td className="px-3 py-2">
                      <p className="font-extrabold text-slate-900">{item.namaSiswa}</p>
                      <p className="text-[11px] text-slate-500">
                        NIS {item.nis}
                        {item.kelas ? ` · Kelas ${item.kelas}` : ''}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">Surat {item.nomorSurat}</p>
                      <p className="text-[11px] text-slate-400">{formatWaktuKeringanan(item.dibuatPada)}</p>
                      {data.filter((baris) => baris.nis === item.nis).length > 1 ? (
                        <button
                          type="button"
                          onClick={() => setNisRiwayat((sekarang) => (sekarang === item.nis ? null : item.nis))}
                          className="mt-1 text-[11px] font-bold text-sky-800 underline"
                        >
                          Riwayat ({data.filter((baris) => baris.nis === item.nis).length})
                        </button>
                      ) : null}
                      {nisRiwayat === item.nis ? (
                        <ul className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                          {data
                            .filter((baris) => baris.nis === item.nis)
                            .slice()
                            .sort((a, b) => b.dibuatPada.localeCompare(a.dibuatPada))
                            .map((baris) => (
                              <li key={baris.id} className="text-[11px] leading-snug text-slate-700">
                                <span className="font-bold">{formatWaktuKeringanan(baris.dibuatPada) || '—'}</span>
                                {' · '}
                                {baris.jenisKegiatan || 'Pengajuan'}
                                {' · '}
                                {rupiahKeringanan(baris.nominalTunggakan)}
                                {' · '}
                                <span className={`rounded-full px-1.5 py-0.5 font-bold ${kelasStatus(baris.statusPersetujuan)}`}>
                                  {labelStatusPengajuanKeringanan(baris.statusPersetujuan)}
                                </span>
                                {baris.statusPersetujuan === 'disetujui' ? (
                                  <button type="button" onClick={() => setSurat(baris)} className="ml-1 font-bold text-emerald-800 underline">
                                    Surat
                                  </button>
                                ) : null}
                              </li>
                            ))}
                        </ul>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 font-bold text-slate-800">{rupiahKeringanan(item.nominalTunggakan)}</td>
                    <td className="max-w-md min-w-[17rem] px-3 py-2">
                      <KolomKesanggupanPengajuan item={item} />
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${kelasStatus(item.statusPersetujuan)}`}>
                        {labelStatusPengajuanKeringanan(item.statusPersetujuan)}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col items-start gap-1">
                        {item.statusPersetujuan === 'menunggu_persetujuan' ? (
                          aksi?.id === item.id ? (
                            <div className="space-y-2">
                              {aksi.jenis === 'tolak' ? (
                                <textarea
                                  value={catatan}
                                  onChange={(event) => setCatatan(event.target.value)}
                                  rows={2}
                                  placeholder="Catatan penolakan (opsional)"
                                  className="w-44 rounded-lg border border-slate-300 px-2 py-1 text-[11px]"
                                />
                              ) : (
                                <p className="w-44 text-[11px] text-slate-600">Setujui dan terbitkan surat rekomendasi?</p>
                              )}
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  disabled={menyimpan}
                                  onClick={() => void putuskan(item, aksi.jenis === 'setuju' ? 'disetujui' : 'ditolak')}
                                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold text-white disabled:opacity-60 ${aksi.jenis === 'setuju' ? 'bg-emerald-700' : 'bg-rose-700'}`}
                                >
                                  {menyimpan ? 'Menyimpan...' : aksi.jenis === 'setuju' ? 'Setujui' : 'Tolak'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAksi(null)
                                    setCatatan('')
                                  }}
                                  className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setAksi({ id: item.id, jenis: 'setuju' })
                                  setCatatan('')
                                }}
                                className="rounded-lg bg-emerald-700 px-2 py-1 text-[11px] font-extrabold text-white"
                              >
                                Setujui
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAksi({ id: item.id, jenis: 'tolak' })
                                  setCatatan('')
                                }}
                                className="rounded-lg bg-rose-700 px-2 py-1 text-[11px] font-extrabold text-white"
                              >
                                Tolak
                              </button>
                            </div>
                          )
                        ) : item.statusPersetujuan === 'disetujui' ? (
                          <button
                            type="button"
                            onClick={() => setSurat(item)}
                            className="rounded-lg border border-emerald-300 px-2 py-1 text-[11px] font-extrabold text-emerald-900"
                          >
                            Buka Surat Rekomendasi
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Selesai</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {tampil.length > BATAS_PENGAJUAN ? (
            <button
              type="button"
              onClick={() => setPengajuanLengkap((nilai) => !nilai)}
              className="w-full rounded-xl border border-slate-200 py-2 text-xs font-bold text-sky-950 hover:bg-slate-50"
            >
              {pengajuanLengkap ? 'Tampilkan lebih sedikit' : 'Lihat selengkapnya'}
            </button>
          ) : null}
          </>
        ) : null}
      </section>
      {surat ? <SuratRekomendasiKeringanan pengajuan={surat} onTutup={() => setSurat(null)} /> : null}
      <ModalFollowUpPengajuanKegiatan
        buka={modalFollowUp}
        onTutup={() => setModalFollowUp(false)}
        unit={unit}
        labelKegiatan={followUp.labelKegiatan}
        belumMengajukan={followUp.belumMengajukan}
        menungguPersetujuan={followUp.menungguPersetujuan}
        memuatTunggakan={memuatTunggakan}
        galatTunggakan={galatTunggakan}
      />
    </>
  )
}
