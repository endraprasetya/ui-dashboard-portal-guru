'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, FileArchive, Loader2 } from 'lucide-react'
import { denganPenandatanganSesi, fetchCetakRaporTahfidz, type DataCetakRaporTahfidz } from '@/lib/cetak-rapor-tahfidz'
import { muatKirimRaporHq, type KirimRaporHq } from '@/lib/rapor-hq-kirim'
import { periodeAjaranSekarang } from '@/lib/rapor-tahfidz-nilai'
import { ASESMEN_TAHFIDZ } from '@/lib/materi-ujian-tahfidz'
import { normalKelas, teacherDisplayName } from '@/lib/qiroah'
import { fetchSiswaBinaan, type Siswa } from '@/lib/siswa'
import { bandingkanSiswaAbsenResmi, siapkanDaftarSiswaModulAktif } from '@/lib/siswa-kelas-aktif'
import { namaArsipRaporHq, unduhArsipPdfRapor } from '@/lib/unduh-pdf-rapor'

function raporDisetujui(row: KirimRaporHq, idSiswa: string, asesmen: string) {
  if (String(row.idSiswa) !== String(idSiswa)) return false
  if (String(row.asesmen || '').toUpperCase() !== asesmen.toUpperCase()) return false
  return row.statusPemeriksa === 'Diperiksa' && row.jenisCatatan !== 'revisi'
}

export function EksporArsipRaporHq({ currentUser }: { currentUser?: unknown }) {
  const [siswa, setSiswa] = useState<Siswa[]>([])
  const [kirim, setKirim] = useState<KirimRaporHq[]>([])
  const [kelas, setKelas] = useState('')
  const [asesmen, setAsesmen] = useState('ASAS')
  const [hanyaDisetujui, setHanyaDisetujui] = useState(true)
  const [memuat, setMemuat] = useState(false)
  const [pesan, setPesan] = useState('')
  const namaGuru = teacherDisplayName(currentUser) || 'Guru'
  const { tahunAjaran } = periodeAjaranSekarang()

  useEffect(() => {
    let batal = false
    fetchSiswaBinaan(currentUser as never).then((data) => {
      if (!batal) setSiswa(siapkanDaftarSiswaModulAktif(data))
    })
    muatKirimRaporHq().then((hasil) => {
      if (!batal) setKirim(hasil.data || [])
    })
    return () => {
      batal = true
    }
  }, [currentUser])

  const kelasDaftar = useMemo(() => {
    const unik = new Set(siswa.map((item) => normalKelas(item.kelas)).filter(Boolean))
    return [...unik].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))
  }, [siswa])
  const kelasAktif = kelas || kelasDaftar[0] || ''
  const siswaKelas = useMemo(
    () =>
      siswa
        .filter((item) => normalKelas(item.kelas) === kelasAktif)
        .sort((a, b) => bandingkanSiswaAbsenResmi(a, b)),
    [siswa, kelasAktif],
  )
  const idDisetujui = useMemo(() => {
    const kumpulan = new Set<string>()
    for (const row of kirim) {
      if (siswaKelas.some((item) => raporDisetujui(row, item.id_siswa, asesmen))) kumpulan.add(String(row.idSiswa))
    }
    return kumpulan
  }, [kirim, siswaKelas, asesmen])
  const sasaran = hanyaDisetujui ? siswaKelas.filter((item) => idDisetujui.has(String(item.id_siswa))) : siswaKelas
  const namaZip = namaArsipRaporHq({ asesmen, tahunAjaran, kelas: kelasAktif, namaGuru })

  if (kelasDaftar.length === 0) return null

  const ekspor = async () => {
    if (sasaran.length === 0) {
      setPesan(
        hanyaDisetujui
          ? 'Belum ada rapor yang sudah disetujui pemeriksa di kelas ini. Hilangkan centang untuk mengemas rapor yang sudah berisi nilai.'
          : 'Tidak ada siswa pada kelas yang dipilih.',
      )
      return
    }
    setMemuat(true)
    setPesan(`Menyiapkan ${sasaran.length} rapor…`)
    try {
      const hasil: DataCetakRaporTahfidz[] = []
      for (const item of sasaran) {
        const data = await fetchCetakRaporTahfidz(item.id_siswa, asesmen)
        if (!data) continue
        const siap = denganPenandatanganSesi(data)
        if (!hanyaDisetujui && siap.detail.length === 0 && siap.nilaiRapor == null) continue
        hasil.push(siap)
      }
      if (hasil.length === 0) {
        setPesan('Rapor kelas ini belum berisi nilai yang dapat dicetak.')
        return
      }
      await unduhArsipPdfRapor(hasil, namaZip, (index, nama) => {
        setPesan(`Mengemas ${index}/${hasil.length}: ${nama}`)
      })
      setPesan(`Arsip ${namaZip} berisi ${hasil.length} PDF berhasil diunduh.`)
    } catch (error) {
      setPesan(error instanceof Error ? error.message : 'Gagal membuat arsip PDF.')
    } finally {
      setMemuat(false)
    }
  }

  return (
    <section className="w-full min-w-0 rounded-2xl border border-sky-200 bg-sky-50/80 p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <FileArchive className="size-6 shrink-0 text-sky-800 sm:mt-0.5" />
        <div className="min-w-0 w-full flex-1">
          <h3 className="text-sm font-extrabold text-sky-950">Arsip PDF Rapor HQ</h3>
          <p className="mt-1 text-xs leading-relaxed text-sky-900">
            Unduh kumpulan PDF rapor satu kelas sebagai berkas {namaZip}. Tata letak mengikuti cetak Rapor HQ yang
            sudah berjalan.
          </p>
          <div className="mt-3 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
            <label className="min-w-0 text-xs font-bold text-sky-950">
              Kelas
              <select
                value={kelasAktif}
                onChange={(event) => setKelas(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-sky-300 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                {kelasDaftar.map((item) => (
                  <option key={item} value={item}>
                    {item} · {siswa.filter((row) => normalKelas(row.kelas) === item).length} murid
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 text-xs font-bold text-sky-950">
              Asesmen
              <select
                value={asesmen}
                onChange={(event) => setAsesmen(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-sky-300 bg-white px-3 py-2.5 text-sm font-semibold"
              >
                {ASESMEN_TAHFIDZ.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={ekspor}
              disabled={memuat || sasaran.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-800 px-3 py-2.5 text-xs font-bold text-white disabled:opacity-60"
            >
              {memuat ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
              Unduh {sasaran.length} PDF (.zip)
            </button>
          </div>
          <label className="mt-3 flex items-start gap-2 text-xs font-semibold text-sky-950">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={hanyaDisetujui}
              onChange={(event) => setHanyaDisetujui(event.target.checked)}
            />
            Hanya rapor yang sudah disetujui pemeriksa ({idDisetujui.size} siswa)
          </label>
          {pesan ? <p className="mt-2 text-xs font-semibold text-sky-950">{pesan}</p> : null}
        </div>
      </div>
    </section>
  )
}
