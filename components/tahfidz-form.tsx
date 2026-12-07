'use client'

import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchSiswaBinaan, kunciUserGuru } from '@/lib/siswa'
import { siapkanDaftarSiswaModulAktif } from '@/lib/siswa-kelas-aktif'
import { cariSurah, fetchAllSurah, infoAyatMelebihi, validasiAyatSurat, type InfoBatasAyat, type Surah } from '@/lib/surah'
import {
  formatLabelAyat,
  formatMurojaahRecord,
  kunciHariJakarta,
  parseBagianAyat,
  parseMurojaahTeks,
  parseTugasTeks,
  tanggalTermasukHariIni,
} from '@/lib/tahfidz'
import { ArrowLeft, Save, Edit3, Trash2, XCircle, Search } from 'lucide-react'
import { BidangSuaraMandiri } from '@/components/input-suara'
import { SelTugasRumah } from '@/components/tahfidz-tugas-rumah'
import { PeringatanPrioritasSetoranDialog } from '@/components/peringatan-prioritas-setoran-dialog'
import { PeringatanBatasAyatDialog } from '@/components/peringatan-batas-ayat-dialog'
import {
  cekAbsenSiswaPadaTanggal,
  tanggalKemarinJakarta,
  type HasilCekAbsenSiswa,
} from '@/lib/absensi-siswa-hari'
import { batalSentuhPilih, geserSentuhPilih, lepasSentuhPilih, mulaiSentuhPilih, type JejakSentuh } from '@/lib/sentuh-pilih'

function parseSetoranDate(dateStr: unknown): Date | null {
  if (!dateStr) return null
  const raw = String(dateStr).trim()
  if (!raw) return null

  const slashMatch = raw.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/,
  )
  if (slashMatch) {
    const [, dd, mm, yyyy, hh = '0', min = '0', ss = '0'] = slashMatch
    const parsed = new Date(
      Number(yyyy),
      Number(mm) - 1,
      Number(dd),
      Number(hh),
      Number(min),
      Number(ss),
    )
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  const iso = new Date(raw)
  return Number.isNaN(iso.getTime()) ? null : iso
}

function getSetoranTimestamp(record: any): number {
  const parsed = parseSetoranDate(record?.tanggal)
  if (parsed) return parsed.getTime()

  const idDigits = Number(String(record?.id_setoran || '').replace(/\D/g, ''))
  return Number.isFinite(idDigits) ? idDigits : 0
}

function pickLatestSetoran(records: any[], limit = 5) {
  return [...records]
    .sort((a, b) => getSetoranTimestamp(b) - getSetoranTimestamp(a))
    .slice(0, limit)
}

async function fetchSetoranSiswa(idSiswa: string) {
  const pageSize = 1000
  const all: any[] = []
  let from = 0

  while (true) {
    const { data, error } = await supabase
      .from('setoran_tahfidz')
      .select('*')
      .eq('id_siswa', idSiswa)
      .range(from, from + pageSize - 1)

    if (error) return { data: all, error }
    const rows = data || []
    all.push(...rows)
    if (rows.length < pageSize) break
    from += pageSize
  }

  return { data: all, error: null }
}

export function TahfidzForm({ onBack, currentUser }: { onBack: () => void; currentUser?: any }) {
  const [students, setStudents] = useState<any[]>([])
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [peringatanAyat, setPeringatanAyat] = useState<InfoBatasAyat | { pesan: string } | null>(null)

  const peringatAyat = (surah: string, ayat: string, konteks: string) => {
    const info = infoAyatMelebihi(surahs, surah, ayat, konteks)
    if (info) setPeringatanAyat(info)
  }

  const validasiFormTahfidz = () => {
    const cek: [string, string, string, string][] = [
      ['Ziyadah', hSurah, hMulai, hSelesai],
      ['Murojaah (surah awal)', mSurahMulai, mMulaiA, mSelesaiA],
      ['Murojaah (surah akhir)', mSurahSelesai, mMulaiE, mSelesaiE],
    ]
    if (tugasH) cek.push(['Tugas ziyadah', tugasZSurah, tugasZAyatMulai, tugasZAyatSelesai])
    if (tugasM) {
      cek.push(['Tugas murojaah (surah awal)', tugasMSurah, tugasMAyatMulai, tugasMAyatSelesai])
      cek.push(['Tugas murojaah (surah akhir)', tugasMSurahSelesai, tugasMAyatMulaiE, tugasMAyatSelesaiE])
    }
    for (const [konteks, surah, mulai, selesai] of cek) {
      const galat = validasiAyatSurat(surahs, surah, mulai, selesai, konteks)
      if (galat) return galat
    }
    return null
  }
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  // State Riwayat Terakhir & Mode Edit
  const [latestRecords, setLatestRecords] = useState<any[]>([])
  const [riwayatKunci, setRiwayatKunci] = useState(0)
  const [memuatRiwayat, setMemuatRiwayat] = useState(false)
  const [editIdSetoran, setEditIdSetoran] = useState('')
  const jejakSentuh = useRef<JejakSentuh | null>(null)
  const klikSetelahSentuh = useRef(false)
  const latestRecord = latestRecords[0] || null

  // State Form Utama
  const [idSiswa, setIdSiswa] = useState('')
  const [studentSearchQuery, setStudentSearchQuery] = useState('')
  const [isStudentSearchOpen, setIsStudentSearchOpen] = useState(false)
  const studentSearchRef = useRef<HTMLDivElement>(null)
  
  // Ziyadah State
  const [hSurah, setHSurah] = useState('')
  const [hMulai, setHMulai] = useState('')
  const [hSelesai, setHSelesai] = useState('')
  const [hNilai, setHNilai] = useState('')
  const [hPesan, setHPesan] = useState('')

  const [siswaSudahSetor, setSiswaSudahSetor] = useState<Set<string>>(new Set())
  const [tugasDimuat, setTugasDimuat] = useState(false)
  const [absenHariIni, setAbsenHariIni] = useState<HasilCekAbsenSiswa | null>(null)
  const [peringatanKemarin, setPeringatanKemarin] = useState<string | null>(null)

  const [mSurahMulai, setMSurahMulai] = useState('')
  const [mSurahSelesai, setMSurahSelesai] = useState('')
  const [mMulaiA, setMMulaiA] = useState('')
  const [mSelesaiA, setMSelesaiA] = useState('')
  const [mMulaiE, setMMulaiE] = useState('')
  const [mSelesaiE, setMSelesaiE] = useState('')
  const [mPesan, setMPesan] = useState('')

  // Tugas di Rumah State
  const [tugasH, setTugasH] = useState(false)
  const [tugasZSurah, setTugasZSurah] = useState('')
  const [tugasZAyatMulai, setTugasZAyatMulai] = useState('')
  const [tugasZAyatSelesai, setTugasZAyatSelesai] = useState('')
  const [tugasZPesan, setTugasZPesan] = useState('')

  const [tugasM, setTugasM] = useState(false)
  const [tugasMSurah, setTugasMSurah] = useState('')
  const [tugasMSurahSelesai, setTugasMSurahSelesai] = useState('')
  const [tugasMAyatMulai, setTugasMAyatMulai] = useState('')
  const [tugasMAyatSelesai, setTugasMAyatSelesai] = useState('')
  const [tugasMAyatMulaiE, setTugasMAyatMulaiE] = useState('')
  const [tugasMAyatSelesaiE, setTugasMAyatSelesaiE] = useState('')
  const [tugasMPesan, setTugasMPesan] = useState('')

  const galatAyat = useMemo(
    () => validasiFormTahfidz(),
    [
      surahs,
      hSurah,
      hMulai,
      hSelesai,
      mSurahMulai,
      mSurahSelesai,
      mMulaiA,
      mSelesaiA,
      mMulaiE,
      mSelesaiE,
      tugasH,
      tugasM,
      tugasZSurah,
      tugasZAyatMulai,
      tugasZAyatSelesai,
      tugasMSurah,
      tugasMSurahSelesai,
      tugasMAyatMulai,
      tugasMAyatSelesai,
      tugasMAyatMulaiE,
      tugasMAyatSelesaiE,
    ],
  )

  const infoAyatAktif = useMemo(() => {
    const cek: [string, string, string][] = [
      ['Ziyadah', hSurah, hMulai],
      ['Ziyadah (ayat selesai)', hSurah, hSelesai],
      ['Murojaah (surah awal)', mSurahMulai, mMulaiA],
      ['Murojaah (surah awal, ayat selesai)', mSurahMulai, mSelesaiA],
      ['Murojaah (surah akhir)', mSurahSelesai, mMulaiE],
      ['Murojaah (surah akhir, ayat selesai)', mSurahSelesai, mSelesaiE],
    ]
    if (tugasH) {
      cek.push(['Tugas ziyadah', tugasZSurah, tugasZAyatMulai], ['Tugas ziyadah (ayat selesai)', tugasZSurah, tugasZAyatSelesai])
    }
    if (tugasM) {
      cek.push(
        ['Tugas murojaah (surah awal)', tugasMSurah, tugasMAyatMulai],
        ['Tugas murojaah (surah awal, ayat selesai)', tugasMSurah, tugasMAyatSelesai],
        ['Tugas murojaah (surah akhir)', tugasMSurahSelesai, tugasMAyatMulaiE],
        ['Tugas murojaah (surah akhir, ayat selesai)', tugasMSurahSelesai, tugasMAyatSelesaiE],
      )
    }
    return cek.map(([konteks, surah, ayat]) => infoAyatMelebihi(surahs, surah, ayat, konteks)).find(Boolean) ?? null
  }, [
    surahs,
    hSurah,
    hMulai,
    hSelesai,
    mSurahMulai,
    mSurahSelesai,
    mMulaiA,
    mSelesaiA,
    mMulaiE,
    mSelesaiE,
    tugasH,
    tugasM,
    tugasZSurah,
    tugasZAyatMulai,
    tugasZAyatSelesai,
    tugasMSurah,
    tugasMSurahSelesai,
    tugasMAyatMulai,
    tugasMAyatSelesai,
    tugasMAyatMulaiE,
    tugasMAyatSelesaiE,
  ])

  useEffect(() => {
    if (infoAyatAktif) setPeringatanAyat(infoAyatAktif)
  }, [infoAyatAktif])

  // Tutup dropdown pencarian siswa saat klik di luar
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (studentSearchRef.current && !studentSearchRef.current.contains(event.target as Node)) {
        setIsStudentSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Ambil daftar siswa dan daftar surah dari Supabase saat pertama buka
  useEffect(() => {
    async function fetchData() {
      if (!currentUser) {
        setStudents([])
        return
      }
      const dataSiswa = await fetchSiswaBinaan(currentUser)
      setStudents(siapkanDaftarSiswaModulAktif(dataSiswa))

      // 2. Ambil data surah dari tabel Supabase dengan caching (urutan terbalik: An-Naas di atas)
      const dataSurah = await fetchAllSurah()
      setSurahs(dataSurah)
    }
    fetchData()
  }, [kunciUserGuru(currentUser)])

  const resetInputFields = useCallback(() => {
    setEditIdSetoran('')
    setTugasDimuat(false)
    setHSurah('')
    setHMulai('')
    setHSelesai('')
    setHNilai('')
    setHPesan('')
    setMSurahMulai('')
    setMSurahSelesai('')
    setMMulaiA('')
    setMSelesaiA('')
    setMMulaiE('')
    setMSelesaiE('')
    setMPesan('')
    setTugasH(false)
    setTugasZSurah('')
    setTugasZAyatMulai('')
    setTugasZAyatSelesai('')
    setTugasZPesan('')
    setTugasM(false)
    setTugasMSurah('')
    setTugasMSurahSelesai('')
    setTugasMAyatMulai('')
    setTugasMAyatSelesai('')
    setTugasMAyatMulaiE('')
    setTugasMAyatSelesaiE('')
    setTugasMPesan('')
  }, [])

  // Fungsi saat Siswa Dipilih (Menampilkan Riwayat Terakhir)
  // Menggunakan useCallback untuk mencegah re-creation function pada setiap render
  const handleStudentChange = useCallback(async (selectedId: string, studentName?: string, kelas?: string, unitSiswa?: string) => {
    setIdSiswa(selectedId)
    if (studentName) setStudentSearchQuery(studentName)
    resetInputFields()
    setLatestRecords([])
    setIsStudentSearchOpen(false)
    setAbsenHariIni(null)
    setPeringatanKemarin(null)

    if (!selectedId) return
    setMemuatRiwayat(true)
    setRiwayatKunci((n) => n + 1)

    const siswa =
      kelas !== undefined
        ? { kelas, nama: studentName || '' }
        : (() => {
            const baris = students.find((s) => String(s.id_siswa) === String(selectedId))
            return {
              kelas: String(baris?.kelas || ''),
              nama: String(baris?.nama_siswa || studentName || ''),
              unit: String(baris?.unit || ''),
            }
          })()
    const unitAbsen = unitSiswa || ('unit' in siswa ? siswa.unit : '') || currentUser?.unit || ''

    const hari = kunciHariJakarta()
    const kemarin = tanggalKemarinJakarta(hari)
    void Promise.all([
      cekAbsenSiswaPadaTanggal({
        idSiswa: selectedId,
        namaSiswa: siswa.nama,
        kelas: siswa.kelas,
        tanggal: hari,
        unit: unitAbsen,
      }),
      cekAbsenSiswaPadaTanggal({
        idSiswa: selectedId,
        namaSiswa: siswa.nama,
        kelas: siswa.kelas,
        tanggal: kemarin,
        unit: unitAbsen,
      }),
    ]).then(([hariIni, kemarinAbsen]) => {
      setAbsenHariIni(hariIni)
      if (kemarinAbsen.tidakMasuk) {
        const nama = siswa.nama || studentName || 'siswa'
        setPeringatanKemarin(
          `Ananda ${nama} kemarin tidak masuk, mohon didahulukan untuk setoran Tahfidz dan Qiroahnya`,
        )
      }
    })

  }, [currentUser?.unit, resetInputFields, students])

  useEffect(() => {
    if (!idSiswa) {
      setLatestRecords([])
      setMemuatRiwayat(false)
      return
    }
    let batal = false
    setMemuatRiwayat(true)
    ;(async () => {
      const { data, error } = await fetchSetoranSiswa(idSiswa)
      if (batal) return
      if (error) {
        console.error('Gagal mengambil riwayat setoran:', error.message)
        setLatestRecords([])
      } else {
        setLatestRecords(pickLatestSetoran(data, 5))
      }
      setMemuatRiwayat(false)
    })()
    return () => {
      batal = true
    }
  }, [idSiswa, riwayatKunci])

  const filteredStudents = students.filter((s) => {
    const sudah = siswaSudahSetor.has(String(s.id_siswa))
    const query = studentSearchQuery.trim().toLowerCase()
    if (!query) return true
    const name = String(s.nama_siswa || '').toLowerCase()
    const tokens = query.split(/\s+/).filter(Boolean)
    return tokens.every((token) => name.includes(token))
  }).slice(0, 50)

  // Format tanggal untuk display
  const formatDateString = (dateStr: string) => {
    if (!dateStr) return '-'
    if (dateStr.includes('/')) {
      return dateStr.split(' ')[0]
    }
    try {
      const d = new Date(dateStr)
      if (isNaN(d.getTime())) return dateStr
      return d.toLocaleDateString('id-ID')
    } catch {
      return dateStr
    }
  }

  const formatMurojaah = (record: any) => formatMurojaahRecord(record)

  const resetSetelahSimpan = () => {
    resetInputFields()
    setIdSiswa('')
    setStudentSearchQuery('')
    setLatestRecords([])
    setIsStudentSearchOpen(false)
    setAbsenHariIni(null)
    setPeringatanKemarin(null)
  }

  const inputSetoranDiblokir = Boolean(absenHariIni?.tidakMasuk && !editIdSetoran)

  const muatSiswaSudahSetor = useCallback(async () => {
    const hari = kunciHariJakarta()
    const mulai = new Date(`${hari}T00:00:00+07:00`)
    mulai.setDate(mulai.getDate() - 1)
    const { data, error } = await supabase
      .from('setoran_tahfidz')
      .select('id_siswa, tanggal')
      .gte('tanggal', mulai.toISOString().slice(0, 10))

    if (error) {
      console.error('Gagal memuat siswa yang sudah setor:', error.message)
      return
    }

    const ids = new Set<string>()
    for (const row of data || []) {
      if (row.id_siswa && tanggalTermasukHariIni(row.tanggal, hari)) ids.add(String(row.id_siswa))
    }
    setSiswaSudahSetor(ids)
  }, [])

  useEffect(() => {
    muatSiswaSudahSetor()
  }, [muatSiswaSudahSetor])

  const isiAngka = (nilai: unknown) => {
    const [awal, akhir] = String(nilai || '').split(/\s+s\.d\s+/i)
    const ambil = (bagian: string) => {
      const rentang = String(bagian || '').match(/(\d+)\s*[-–]\s*(\d+)/)
      if (rentang) return [rentang[1], rentang[2]]
      const satu = String(bagian || '').match(/(\d+)/)
      return satu ? [satu[1], satu[1]] : ['', '']
    }
    return { awal: ambil(awal), akhir: ambil(akhir) }
  }

  const handleLoadEdit = () => {
    if (!latestRecord) return
    resetInputFields()
    setEditIdSetoran(latestRecord.id_setoran)
    const parsedZiyadah = parseBagianAyat(String(latestRecord.surah_ziyadah || latestRecord.hafalan_baru || ''))
    const mulaiZ = latestRecord.ayat_mulai && latestRecord.ayat_mulai !== '-' ? String(latestRecord.ayat_mulai) : ''
    const selesaiZ = latestRecord.ayat_selesai && latestRecord.ayat_selesai !== '-' ? String(latestRecord.ayat_selesai) : ''
    setHSurah(parsedZiyadah?.surah || '')
    setHMulai(mulaiZ || parsedZiyadah?.mulai || '')
    setHSelesai(selesaiZ || parsedZiyadah?.selesai || '')
    setHNilai(latestRecord.status || 'Lancar')
    setHPesan(latestRecord.keterangan_pesan_hafalan || latestRecord.keterangan || '')

    const parsedMurojaah = parseMurojaahTeks(latestRecord.murojaah)
    const surahM = String(latestRecord.surah_murojaah || '').split(/\s+s\.d\s+/i)
    setMSurahMulai((surahM[0] || parsedMurojaah?.awal?.surah || '').trim())
    setMSurahSelesai((surahM[1] || parsedMurojaah?.akhir?.surah || '').trim())
    const angkaM = isiAngka(latestRecord.ayat_murojaah)
    setMMulaiA(angkaM.awal[0] || parsedMurojaah?.awal?.mulai || '')
    setMSelesaiA(angkaM.awal[1] || parsedMurojaah?.awal?.selesai || '')
    setMMulaiE(angkaM.akhir[0] || parsedMurojaah?.akhir?.mulai || '')
    setMSelesaiE(angkaM.akhir[1] || parsedMurojaah?.akhir?.selesai || '')
    const pesanM = String(latestRecord.keterangan_pesan_murojaah || '').trim()
    setMPesan(pesanM && pesanM !== '-' ? pesanM : '')

    const parsedTugas = parseTugasTeks(latestRecord.tugas_rumah)
    const surahTugas = String(latestRecord.surah_tugas || '').trim()
    const adaZiyadah = Boolean((surahTugas && surahTugas !== '-') || parsedTugas.ziyadah)
    const adaMurojaahTugas = Boolean(parsedTugas.murojaah)
    if (adaZiyadah) {
      setTugasH(true)
      setTugasZSurah(surahTugas && surahTugas !== '-' ? surahTugas : parsedTugas.ziyadah?.surah || '')
      setTugasZAyatMulai(
        latestRecord.ayat_mulai_tugas && latestRecord.ayat_mulai_tugas !== '-'
          ? String(latestRecord.ayat_mulai_tugas)
          : parsedTugas.ziyadah?.mulai || '',
      )
      setTugasZAyatSelesai(
        latestRecord.ayat_selesai_tugas && latestRecord.ayat_selesai_tugas !== '-'
          ? String(latestRecord.ayat_selesai_tugas)
          : parsedTugas.ziyadah?.selesai || '',
      )
      setTugasZPesan(parsedTugas.ziyadah?.catatan || '')
    }
    if (adaMurojaahTugas && parsedTugas.murojaah) {
      const rentang = String(latestRecord.tugas_rumah || '')
        .split('|')
        .slice(1)
        .join('|')
        .replace(/^[ZM]\s*:\s*/i, '')
        .trim()
      const lanjut = parseMurojaahTeks(rentang)
      const awal = lanjut?.awal || parsedTugas.murojaah
      const akhir = lanjut?.akhir
      setTugasM(true)
      setTugasMSurah(awal?.surah || '')
      setTugasMAyatMulai(awal?.mulai || '')
      setTugasMAyatSelesai(awal?.selesai || '')
      setTugasMSurahSelesai(akhir?.surah || '')
      setTugasMAyatMulaiE(akhir?.mulai || '')
      setTugasMAyatSelesaiE(akhir?.selesai || '')
      setTugasMPesan(akhir?.catatan || awal?.catatan || '')
    }
    setTugasDimuat(adaZiyadah || adaMurojaahTugas)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCancelEdit = () => {
    resetInputFields()
  }

  // Simpan / Update ke Supabase
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!idSiswa) {
      alert('Silakan pilih siswa terlebih dahulu!')
      return
    }

    if (inputSetoranDiblokir) {
      alert(
        `Siswa berstatus tidak masuk hari ini (${absenHariIni?.status || 'Sakit/Izin/Alpa'}). Setoran Tahfidz tidak dapat diinput.`,
      )
      return
    }

    const galatAyat = validasiFormTahfidz()
    if (galatAyat) {
      setPeringatanAyat(infoAyatAktif || { pesan: galatAyat })
      return
    }

    setLoading(true)
    setSuccessMessage('')

    const awalMurojaah = formatLabelAyat(mSurahMulai, mMulaiA, mSelesaiA)
    const akhirMurojaah = formatLabelAyat(mSurahSelesai, mMulaiE, mSelesaiE)
    const teksMurojaah =
      awalMurojaah && akhirMurojaah && awalMurojaah !== akhirMurojaah
        ? `${awalMurojaah} s.d ${akhirMurojaah}`
        : awalMurojaah || akhirMurojaah
    const rentangAngka = (mulai: string, selesai: string) =>
      mulai && selesai ? `${mulai}-${selesai}` : mulai || selesai
    const adaMurojaah = Boolean(
      mSurahMulai.trim() || mSurahSelesai.trim() || mMulaiA || mSelesaiA || mMulaiE || mSelesaiE || mPesan.trim(),
    )
    const awalTugasM = formatLabelAyat(tugasMSurah, tugasMAyatMulai, tugasMAyatSelesai)
    const akhirTugasM = formatLabelAyat(tugasMSurahSelesai, tugasMAyatMulaiE, tugasMAyatSelesaiE)
    const teksTugasM =
      awalTugasM && akhirTugasM && awalTugasM !== akhirTugasM ? `${awalTugasM} s.d ${akhirTugasM}` : awalTugasM || akhirTugasM
    const bagianTugas = [
      tugasH ? [formatLabelAyat(tugasZSurah, tugasZAyatMulai, tugasZAyatSelesai), tugasZPesan.trim()].filter(Boolean).join(' · ') : '',
      tugasM ? [teksTugasM, tugasMPesan.trim()].filter(Boolean).join(' · ') : '',
    ].filter(Boolean)

    const payload: Record<string, string> = {
      hafalan_baru: hSurah.trim(),
      ayat_mulai: hMulai,
      ayat_selesai: hSelesai,
      status: hNilai || 'Lancar',
      keterangan_pesan_hafalan: hPesan,
      surah_ziyadah: hSurah.trim(),
      ayat_ziyadah: rentangAngka(hMulai, hSelesai),
      nama_ustadz: currentUser?.nama_lengkap || currentUser?.nama || currentUser?.username || '',
    }

    if (adaMurojaah || !editIdSetoran) {
      payload.murojaah = teksMurojaah || '-'
      payload.surah_murojaah = [mSurahMulai.trim(), mSurahSelesai.trim()].filter(Boolean).join(' s.d ')
      payload.ayat_murojaah = [rentangAngka(mMulaiA, mSelesaiA), rentangAngka(mMulaiE, mSelesaiE)].filter(Boolean).join(' s.d ')
      payload.keterangan_pesan_murojaah = mPesan.trim() || '-'
    }

    if (tugasH || tugasM || !editIdSetoran || tugasDimuat) {
      payload.tugas_rumah = bagianTugas.join(' | ') || '-'
      payload.surah_tugas = tugasH ? tugasZSurah.trim() : ''
      payload.ayat_mulai_tugas = tugasH ? tugasZAyatMulai : ''
      payload.ayat_selesai_tugas = tugasH ? tugasZAyatSelesai : ''
      payload.tipe_tugas = [tugasH ? 'Ziyadah' : '', tugasM ? 'Murojaah' : ''].filter(Boolean).join(' & ') || '-'
    }

    const siswaTersimpan = idSiswa
    if (editIdSetoran) {
      const { error } = await supabase.from('setoran_tahfidz').update(payload).eq('id_setoran', editIdSetoran)
      setLoading(false)
      if (error) {
        alert('Gagal memperbarui data: ' + error.message)
        return
      }
    } else {
      const { error } = await supabase.from('setoran_tahfidz').insert([
        {
          id_setoran: 'STR-' + Date.now(),
          tanggal: new Date().toISOString(),
          id_siswa: idSiswa,
          ...payload,
        },
      ])
      setLoading(false)
      if (error) {
        alert('Gagal menyimpan setoran: ' + error.message)
        return
      }
    }

    setSuccessMessage('Alhamdulillah setoran siswa berhasil di simpan.')
    resetSetelahSimpan()
    setSiswaSudahSetor((prev) => new Set(prev).add(String(siswaTersimpan)))
  }

  const handleDelete = async (record: { id_setoran?: string }) => {
    if (!record?.id_setoran) return
    if (!confirm('Yakin ingin menghapus riwayat setoran ini?')) return
    const { error } = await supabase.from('setoran_tahfidz').delete().eq('id_setoran', record.id_setoran)
    if (error) {
      alert('Gagal menghapus data: ' + error.message)
      return
    }
    if (editIdSetoran === record.id_setoran) resetInputFields()
    setSuccessMessage('Riwayat setoran berhasil dihapus.')
    if (idSiswa) handleStudentChange(idSiswa, studentSearchQuery)
    muatSiswaSudahSetor()
  }

  return (
    <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* Datalist Global untuk Pencarian Surah Canggih dari Supabase */}
      <datalist id="listSurah">
        {surahs.map((s) => (
          <option key={s.nomor_surat} value={s.nama_surat}>
            {s.nama_surat} ({s.jumlah_ayat} Ayat - Juz {s.juz})
          </option>
        ))}
      </datalist>

      {/* Tombol Kembali */}
      <button
        type="button"
        onClick={onBack}
        className="mb-5 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-amber-600"
      >
        <ArrowLeft className="size-4" /> Kembali ke Menu Tahfidz
      </button>

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-extrabold text-slate-900">
          {editIdSetoran ? 'Edit Setoran Tahfidz' : 'Form Setoran Tahfidz'}
        </h2>
        {editIdSetoran && (
          <button
            type="button"
            onClick={handleCancelEdit}
            className="flex items-center gap-1 rounded-lg bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-300"
          >
            <XCircle className="size-4" /> Batal Edit
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Pilih Siswa - Searchable Select */}
        <div className="mb-3 relative" ref={studentSearchRef}>
          <label className="mb-1 block text-sm font-bold text-slate-700">Pilih Siswa</label>
          <p className="mb-1 text-[11px] text-slate-500">
            Hanya siswa binaan Anda. Ketik nama untuk memfilter.
          </p>
          {students.length === 0 && (
            <p className="mb-2 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">
              Tidak ada siswa binaan.
            </p>
          )}
          <div className="relative">
            <Search className="absolute left-3 top-3 size-4 text-blue-500" />
            <input
              type="text"
              placeholder="Ketik nama siswa untuk mencari..."
              value={studentSearchQuery}
              onFocus={() => setIsStudentSearchOpen(true)}
              onChange={(e) => {
                setStudentSearchQuery(e.target.value)
                setIsStudentSearchOpen(true)
              }}
              className="w-full rounded-xl border border-blue-400 p-3 pl-10 text-sm focus:border-emerald-600 focus:outline-none bg-blue-50/20 font-semibold text-slate-800"
              required
            />
          </div>

          {/* Dropdown Hasil Pencarian Siswa */}
          {isStudentSearchOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-64 touch-pan-y overflow-y-auto overscroll-contain rounded-xl border border-slate-200 bg-white shadow-xl">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <button
                    key={student.id_siswa}
                    type="button"
                    onPointerDown={(e) => mulaiSentuhPilih(jejakSentuh, klikSetelahSentuh, e, String(student.id_siswa))}
                    onPointerMove={(e) => geserSentuhPilih(jejakSentuh, e)}
                    onPointerUp={(e) =>
                      lepasSentuhPilih(jejakSentuh, klikSetelahSentuh, e, String(student.id_siswa), () => {
                        void handleStudentChange(student.id_siswa, student.nama_siswa, student.kelas, student.unit)
                      })
                    }
                    onPointerCancel={() => batalSentuhPilih(jejakSentuh)}
                    onMouseDown={(e) => {
                      const jenis = (e.nativeEvent as PointerEvent).pointerType
                      if (jenis && jenis !== 'mouse') return
                      e.preventDefault()
                    }}
                    onClick={() => {
                      if (klikSetelahSentuh.current) {
                        klikSetelahSentuh.current = false
                        return
                      }
                      void handleStudentChange(student.id_siswa, student.nama_siswa, student.kelas, student.unit)
                    }}
                    className="flex w-full touch-manipulation items-center justify-between border-b border-slate-50 px-3 py-3 text-left text-sm transition hover:bg-blue-50"
                  >
                    <span className="font-bold text-slate-800">{student.nama_siswa}</span>
                    <span className="flex items-center gap-1">
                      {siswaSudahSetor.has(String(student.id_siswa)) && (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Sudah diisi
                        </span>
                      )}
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        Kelas {student.kelas}
                      </span>
                    </span>
                  </button>
                ))
              ) : (
                <div className="p-3 text-center text-xs text-slate-400">
                  {studentSearchQuery.trim()
                    ? `Siswa dengan nama "${studentSearchQuery}" tidak ditemukan`
                    : 'Tidak ada siswa binaan.'}
                </div>
              )}
            </div>
          )}
        </div>

        {inputSetoranDiblokir && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
          >
            Siswa berstatus tidak masuk hari ini ({absenHariIni?.status || 'Sakit/Izin/Alpa'}). Form setoran Tahfidz
            dinonaktifkan untuk hari ini.
          </div>
        )}

        {/* Tabel Riwayat Terakhir — tampil di HP dan desktop, tidak disembunyikan */}
        {(idSiswa || latestRecords.length > 0) && (
          <div className="w-full max-w-full rounded-xl border border-amber-300 bg-amber-50/60 p-3 shadow-sm sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Riwayat Setoran Terakhir Santri:
              </span>
              {latestRecords.length > 0 && (
                <button
                  type="button"
                  onClick={handleLoadEdit}
                  className="inline-flex shrink-0 items-center gap-1 rounded bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white shadow hover:bg-amber-700"
                >
                  <Edit3 className="size-3" /> Edit Teratas
                </button>
              )}
            </div>

            {memuatRiwayat && latestRecords.length === 0 && (
              <p className="text-xs font-semibold text-amber-800">Memuat riwayat setoran...</p>
            )}
            {!memuatRiwayat && latestRecords.length === 0 && (
              <p className="text-xs font-semibold text-amber-800">Belum ada riwayat setoran untuk siswa ini.</p>
            )}

            {latestRecords.length > 0 && (
            <div className="w-full max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-amber-200 bg-white">
              <p className="border-b border-amber-100 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 md:hidden">
                Geser tabel ke samping untuk melihat seluruh kolom.
              </p>
              <table className="w-max min-w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-amber-100/70 font-bold text-amber-900">
                    <th className="border-b border-amber-200 p-2.5">Tgl</th>
                    <th className="border-b border-amber-200 p-2.5">Ziyadah</th>
                    <th className="border-b border-amber-200 p-2.5 text-center">Status</th>
                    <th className="border-b border-amber-200 p-2.5">Murojaah</th>
                    <th className="border-b border-amber-200 p-2.5 min-w-[12rem]">Tugas Di Rumah</th>
                    <th className="border-b border-amber-200 p-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {latestRecords.map((rec, index) => (
                    <tr key={rec.id_setoran || index} className="hover:bg-amber-50/40">
                      <td className="whitespace-nowrap p-2.5 font-semibold text-slate-700">
                        {formatDateString(rec.tanggal)}
                      </td>
                      <td className="p-2.5 font-bold text-slate-900">
                        {formatLabelAyat(String(rec.hafalan_baru || ''), String(rec.ayat_mulai || ''), String(rec.ayat_selesai || '')) || '-'}
                      </td>
                      <td className="p-2.5 text-center font-bold text-emerald-700">
                        {rec.status || '-'}
                      </td>
                      <td className="p-2.5 text-slate-700">
                        <div>{formatMurojaah(rec)}</div>
                        {rec.keterangan_pesan_murojaah && rec.keterangan_pesan_murojaah !== '-' && (
                          <div className="mt-0.5 text-[11px] leading-4 text-slate-500">{rec.keterangan_pesan_murojaah}</div>
                        )}
                      </td>
                      <td className="p-2.5 text-slate-600">
                        <SelTugasRumah record={rec} setoranBerikutnya={index > 0 ? latestRecords[index - 1] : null} />
                      </td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleDelete(rec)}
                          title="Hapus riwayat ini"
                          className="rounded bg-red-500 p-1 text-white hover:bg-red-600"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        <fieldset disabled={inputSetoranDiblokir} className="space-y-4 disabled:opacity-60">

        {/* KODE ZIYADAH */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-3 mb-3">
          <div className="flex justify-between items-center mb-2">
            <label className="font-bold text-blue-600 text-xs tracking-wider">ZIYADAH</label>
          </div>
          <div>
            <input
              type="text"
              list="listSurah"
              autoComplete="off"
              placeholder="Ketik/Pilih Surah (Cari cepat)..."
              value={hSurah}
              onChange={(e) => {
                const nilai = e.target.value
                setHSurah(nilai)
                const ketemu = cariSurah(surahs, nilai)
                if (!ketemu) return
                const normal = (teks: string) => teks.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’'`]/g, '')
                if (normal(ketemu.nama_surat) !== normal(nilai)) return
                setHSelesai(String(ketemu.jumlah_ayat))
              }}
              className="w-full rounded-lg border border-slate-300 p-2 text-sm mb-2 bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Mulai"
                value={hMulai}
                onChange={(e) => setHMulai(e.target.value)}
                onBlur={() => peringatAyat(hSurah, hMulai, 'Ziyadah')}
                className="rounded-lg border border-slate-300 p-2 text-sm bg-white"
              />
              <input
                type="number"
                placeholder="Sampai"
                value={hSelesai}
                onChange={(e) => setHSelesai(e.target.value)}
                onBlur={() => peringatAyat(hSurah, hSelesai, 'Ziyadah (ayat selesai)')}
                className="rounded-lg border border-slate-300 p-2 text-sm bg-white"
              />
            </div>
            
            <select
              value={hNilai}
              onChange={(e) => setHNilai(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2 text-sm mt-2 text-slate-600 bg-white"
            >
              <option value="" disabled>-- Pilih Penilaian --</option>
              <option value="Lancar">Lancar</option>
              <option value="Belum Lancar">Belum Lancar</option>
            </select>

            <div className="mt-2">
              <BidangSuaraMandiri
                value={hPesan}
                onChange={setHPesan}
                placeholder="Pesan Hafalan"
                rows={2}
                className="w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* KODE MUROJAAH */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-3 mb-3">
          <div className="flex justify-between items-center mb-2">
            <label className="font-bold text-emerald-700 text-xs tracking-wider">MUROJAAH</label>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                list="listSurah"
                autoComplete="off"
                placeholder="Surah A"
                value={mSurahMulai}
                onChange={(e) => setMSurahMulai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-1.5 text-sm bg-white"
              />
              <span className="text-xs font-bold text-slate-500">sd</span>
              <input
                type="text"
                list="listSurah"
                autoComplete="off"
                placeholder="Surah E"
                value={mSurahSelesai}
                onChange={(e) => setMSurahSelesai(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-1.5 text-sm bg-white"
              />
            </div>
            
            <div className="grid grid-cols-12 gap-1 items-center mb-2">
              <div className="col-span-3">
                <input type="number" placeholder="Ayat A" value={mMulaiA} onChange={(e) => setMMulaiA(e.target.value)} onBlur={() => peringatAyat(mSurahMulai, mMulaiA, 'Murojaah (surah awal)')} className="w-full rounded border border-slate-300 p-1.5 text-xs bg-white" />
              </div>
              <div className="col-span-3">
                <input type="number" placeholder="Selesai A" value={mSelesaiA} onChange={(e) => setMSelesaiA(e.target.value)} onBlur={() => peringatAyat(mSurahMulai, mSelesaiA, 'Murojaah (surah awal, ayat selesai)')} className="w-full rounded border border-slate-300 p-1.5 text-xs bg-white" />
              </div>
              <div className="col-span-1 text-center font-bold text-xs text-slate-500">sd</div>
              <div className="col-span-2">
                <input type="number" placeholder="Mulai E" value={mMulaiE} onChange={(e) => setMMulaiE(e.target.value)} onBlur={() => peringatAyat(mSurahSelesai, mMulaiE, 'Murojaah (surah akhir)')} className="w-full rounded border border-slate-300 p-1.5 text-xs bg-white" />
              </div>
              <div className="col-span-3">
                <input type="number" placeholder="Selesai E" value={mSelesaiE} onChange={(e) => setMSelesaiE(e.target.value)} onBlur={() => peringatAyat(mSurahSelesai, mSelesaiE, 'Murojaah (surah akhir, ayat selesai)')} className="w-full rounded border border-slate-300 p-1.5 text-xs bg-white" />
              </div>
            </div>

            <textarea
              placeholder="Pesan Murojaah"
              value={mPesan}
              onChange={(e) => setMPesan(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2 text-sm mt-2 bg-white"
            ></textarea>
          </div>
        </div>

        {/* TUGAS DI RUMAH */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/30 p-3 mb-4">
          <label className="block font-bold text-sky-800 text-xs tracking-wider mb-2">TUGAS DI RUMAH</label>
          
          <div className="p-2 mb-2 border rounded border-sky-100 bg-white">
            <label className="flex items-center gap-2 text-sm font-bold text-blue-600 cursor-pointer">
              <input
                type="checkbox"
                checked={tugasH}
                onChange={(e) => setTugasH(e.target.checked)}
                className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Tugas Ziyadah
            </label>
            {tugasH && (
              <div className="mt-2 space-y-2">
                <input type="text" list="listSurah" autoComplete="off" placeholder="Cari Surah..." value={tugasZSurah} onChange={(e) => setTugasZSurah(e.target.value)} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" placeholder="Mulai" value={tugasZAyatMulai} onChange={(e) => setTugasZAyatMulai(e.target.value)} onBlur={() => peringatAyat(tugasZSurah, tugasZAyatMulai, 'Tugas ziyadah')} className="rounded border border-slate-300 p-1.5 text-sm" />
                  <input type="number" placeholder="Sampai" value={tugasZAyatSelesai} onChange={(e) => setTugasZAyatSelesai(e.target.value)} onBlur={() => peringatAyat(tugasZSurah, tugasZAyatSelesai, 'Tugas ziyadah (ayat selesai)')} className="rounded border border-slate-300 p-1.5 text-sm" />
                </div>
                <input type="text" placeholder="Keterangan tugas..." value={tugasZPesan} onChange={(e) => setTugasZPesan(e.target.value)} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
              </div>
            )}
          </div>

          <div className="p-2 border rounded border-emerald-100 bg-white">
            <label className="flex items-center gap-2 text-sm font-bold text-emerald-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tugasM}
                onChange={(e) => setTugasM(e.target.checked)}
                className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Tugas Murojaah
            </label>
            {tugasM && (
              <div className="mt-2 space-y-2">
                <div className="flex items-center gap-2">
                  <input type="text" list="listSurah" autoComplete="off" placeholder="Surah A" value={tugasMSurah} onChange={(e) => setTugasMSurah(e.target.value)} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
                  <span className="text-xs font-bold text-slate-500">sd</span>
                  <input type="text" list="listSurah" autoComplete="off" placeholder="Surah E" value={tugasMSurahSelesai} onChange={(e) => setTugasMSurahSelesai(e.target.value)} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
                </div>
                <div className="grid grid-cols-12 gap-1 items-center">
                  <div className="col-span-3"><input type="number" placeholder="Mulai A" value={tugasMAyatMulai} onChange={(e) => setTugasMAyatMulai(e.target.value)} onBlur={() => peringatAyat(tugasMSurah, tugasMAyatMulai, 'Tugas murojaah (surah awal)')} className="w-full rounded border border-slate-300 p-1 text-xs" /></div>
                  <div className="col-span-3"><input type="number" placeholder="Selesai A" value={tugasMAyatSelesai} onChange={(e) => setTugasMAyatSelesai(e.target.value)} onBlur={() => peringatAyat(tugasMSurah, tugasMAyatSelesai, 'Tugas murojaah (surah awal, ayat selesai)')} className="w-full rounded border border-slate-300 p-1 text-xs" /></div>
                  <div className="col-span-1 text-center font-bold text-xs text-slate-500">sd</div>
                  <div className="col-span-2"><input type="number" placeholder="Mulai E" value={tugasMAyatMulaiE} onChange={(e) => setTugasMAyatMulaiE(e.target.value)} onBlur={() => peringatAyat(tugasMSurahSelesai, tugasMAyatMulaiE, 'Tugas murojaah (surah akhir)')} className="w-full rounded border border-slate-300 p-1 text-xs" /></div>
                  <div className="col-span-3"><input type="number" placeholder="Selesai E" value={tugasMAyatSelesaiE} onChange={(e) => setTugasMAyatSelesaiE(e.target.value)} onBlur={() => peringatAyat(tugasMSurahSelesai, tugasMAyatSelesaiE, 'Tugas murojaah (surah akhir, ayat selesai)')} className="w-full rounded border border-slate-300 p-1 text-xs" /></div>
                </div>
                <input type="text" placeholder="Keterangan tugas..." value={tugasMPesan} onChange={(e) => setTugasMPesan(e.target.value)} className="w-full rounded border border-slate-300 p-1.5 text-sm" />
              </div>
            )}
          </div>
        </div>

        {galatAyat && (
          <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
            {galatAyat} Perbaiki nomor ayat agar tombol simpan aktif.
          </p>
        )}

        {/* Tombol Simpan / Update */}
        <button
          type="submit"
          disabled={loading || Boolean(galatAyat)}
          title={galatAyat ? galatAyat : undefined}
          className={`w-full flex items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-50 ${
            editIdSetoran ? 'bg-amber-600 hover:bg-amber-700' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          <Save className="size-5" />
          {loading ? 'Menyimpan...' : editIdSetoran ? 'PERBARUI SETORAN' : 'SIMPAN SETORAN'}
        </button>
        {successMessage && (
          <p role="status" className="text-center text-sm font-bold text-emerald-700">
            {successMessage}
          </p>
        )}
        </fieldset>
      </form>

      {peringatanKemarin ? (
        <PeringatanPrioritasSetoranDialog pesan={peringatanKemarin} onTutup={() => setPeringatanKemarin(null)} />
      ) : null}
      {peringatanAyat ? (
        <PeringatanBatasAyatDialog
          info={'namaSurah' in peringatanAyat ? peringatanAyat : null}
          pesan={'pesan' in peringatanAyat ? peringatanAyat.pesan : null}
          onTutup={() => setPeringatanAyat(null)}
        />
      ) : null}
    </div>
  )
}