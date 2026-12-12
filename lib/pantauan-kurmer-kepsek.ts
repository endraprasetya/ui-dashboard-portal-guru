import { kodeMapelDariNama, mapelAktifKelas, type MapelKurmer } from '@/lib/kkm-kurmer'
import {
  deskripsiTpTerisi,
  gabungMasterTp,
  kunciMasterTpMapel,
  type MasterTpBaris,
} from '@/lib/master-tp-kurmer'
import {
  clampJumlahTp,
  JUMLAH_TP_BAWAAN,
  nilaiAkhirKurmer,
  type FilterKurmer,
  type JenisAsesmenKurmer,
} from '@/lib/rapor-kurmer'
import { supabase } from '@/lib/supabase'
import { normalKelas } from '@/lib/qiroah'
import { unitLogin, unitSama } from '@/lib/siswa'

export type BarisPantauanTpKurmer = {
  kelas: string
  mapel: MapelKurmer
  jumlahTp: number
  tpTerisi: number
  persenTp: number
  statusTp: 'Lengkap' | 'Belum lengkap'
}

export type BarisPantauanNilaiKurmer = {
  kelas: string
  mapel: MapelKurmer
  jumlahSiswa: number
  nilaiLengkap: number
  persenNilai: number
  astsTerisi: number
  asasTerisi: number
}

export type BarisStatusRaporKurmer = {
  kelas: string
  mapel: MapelKurmer
  status: 'Siap' | 'TP belum lengkap' | 'Nilai belum lengkap'
  persenTp: number
  persenNilai: number
}

function angkaAtauNull(nilai: unknown) {
  if (nilai == null || nilai === '') return null
  const n = Number(nilai)
  return Number.isFinite(n) ? n : null
}

function adaNilaiTp(row: Record<string, unknown>, jumlah: number) {
  for (let i = 1; i <= jumlah; i++) {
    const v = angkaAtauNull(row[`tp${i}`])
    if (v != null) return true
  }
  return false
}

export async function muatPantauanKurmerKepsek(input: {
  tahunAjaran: string
  semester: string
  kelasDaftar: string[]
  jumlahSiswaPerKelas: Record<string, number>
  asesmen: JenisAsesmenKurmer
  currentUser?: { unit?: string; sekolah?: string } | null
}): Promise<{
  tp: BarisPantauanTpKurmer[]
  nilai: BarisPantauanNilaiKurmer[]
  status: BarisStatusRaporKurmer[]
  galat?: string
}> {
  const unit = unitLogin(input.currentUser)
  const kelasDaftar = input.kelasDaftar.filter(Boolean)
  if (kelasDaftar.length === 0) return { tp: [], nilai: [], status: [] }

  const { data: masterMentah, error: galatMaster } = await supabase
    .from('master_tp')
    .select('kelas,mapel_id,urutan_tp,kode_tp,deskripsi_tp')
    .eq('tahun_ajaran', input.tahunAjaran)
    .eq('semester', input.semester)
    .in('kelas', kelasDaftar)

  if (galatMaster && !/master_tp/i.test(galatMaster.message || '')) {
    return { tp: [], nilai: [], status: [], galat: galatMaster.message }
  }

  const masterPeta = new Map<string, MasterTpBaris[]>()
  for (const row of masterMentah || []) {
    const kunci = kunciMasterTpMapel(String(row.kelas), String(row.mapel_id))
    const daftar = masterPeta.get(kunci) || []
    daftar.push({
      urutan_tp: Number(row.urutan_tp),
      kode_tp: String(row.kode_tp || `TP${row.urutan_tp}`),
      deskripsi_tp: String(row.deskripsi_tp || '').trim(),
    })
    masterPeta.set(kunci, daftar)
  }

  const { data: setelanRows } = await supabase
    .from('rapor_kurmer_setelan')
    .select('kelas,kode_mapel,jumlah_tp')
    .eq('tahun_ajaran', input.tahunAjaran)
    .eq('semester', input.semester)
    .in('kelas', kelasDaftar)

  const jumlahTpMap = new Map<string, number>()
  for (const row of setelanRows || []) {
    jumlahTpMap.set(
      kunciMasterTpMapel(String(row.kelas), String(row.kode_mapel)),
      clampJumlahTp(Number(row.jumlah_tp) || JUMLAH_TP_BAWAAN),
    )
  }

  const { data: nilaiRows, error: galatNilai } = await supabase
    .from('rapor_kurmer_nilai')
    .select(
      'id_siswa,kelas,mata_pelajaran,tp1,tp2,tp3,tp4,tp5,tp6,tp7,tp8,tp9,tp10,nilai_formatif,asts,asas,nilai_akhir,unit',
    )
    .eq('tahun_ajaran', input.tahunAjaran)
    .eq('semester', input.semester)
    .in('kelas', kelasDaftar)

  if (galatNilai) return { tp: [], nilai: [], status: [], galat: galatNilai.message }

  const nilaiBersih = (nilaiRows || []).filter((row) => !unit || unitSama(row.unit, unit))

  const tp: BarisPantauanTpKurmer[] = []
  const nilai: BarisPantauanNilaiKurmer[] = []
  const status: BarisStatusRaporKurmer[] = []

  for (const kelas of kelasDaftar) {
    const mapelList = mapelAktifKelas(kelas).filter((item) => !item.otomatis)
    const jumlahSiswa = input.jumlahSiswaPerKelas[kelas] || 0

    for (const mapel of mapelList) {
      const kunci = kunciMasterTpMapel(kelas, mapel.kode)
      const jumlahTp = jumlahTpMap.get(kunci) ?? JUMLAH_TP_BAWAAN

      const master = gabungMasterTp(jumlahTp, masterPeta.get(kunci) || [])
      const tpTerisi = master.slice(0, jumlahTp).filter((row) => deskripsiTpTerisi(row.deskripsi_tp)).length
      const persenTp = jumlahTp > 0 ? Math.round((tpTerisi / jumlahTp) * 100) : 0
      tp.push({
        kelas,
        mapel,
        jumlahTp,
        tpTerisi,
        persenTp,
        statusTp: tpTerisi >= jumlahTp ? 'Lengkap' : 'Belum lengkap',
      })

      const byMapel = nilaiBersih.filter((row) => {
        if (normalKelas(String(row.kelas)) !== normalKelas(kelas)) return false
        return kodeMapelDariNama(String(row.mata_pelajaran || '')) === mapel.kode
      })

      const idUnik = new Set<string>()
      let nilaiLengkap = 0
      let astsTerisi = 0
      let asasTerisi = 0
      for (const row of byMapel) {
        const id = String(row.id_siswa)
        if (idUnik.has(id)) continue
        idUnik.add(id)
        const nh = angkaAtauNull(row.nilai_formatif)
        const asts = angkaAtauNull(row.asts)
        const asas = angkaAtauNull(row.asas)
        if (asts != null) astsTerisi++
        if (asas != null) asasTerisi++
        const na = nilaiAkhirKurmer(nh, asts, asas, input.asesmen)
        if (na != null || adaNilaiTp(row, jumlahTp)) nilaiLengkap++
      }

      const persenNilai = jumlahSiswa > 0 ? Math.round((nilaiLengkap / jumlahSiswa) * 100) : 0
      nilai.push({
        kelas,
        mapel,
        jumlahSiswa,
        nilaiLengkap,
        persenNilai,
        astsTerisi,
        asasTerisi,
      })

      let statusBaris: BarisStatusRaporKurmer['status'] = 'Siap'
      if (tpTerisi < jumlahTp) statusBaris = 'TP belum lengkap'
      else if (persenNilai < 100 && jumlahSiswa > 0) statusBaris = 'Nilai belum lengkap'
      status.push({ kelas, mapel, status: statusBaris, persenTp, persenNilai })
    }
  }

  tp.sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.mapel.nama.localeCompare(b.mapel.nama, 'id'))
  nilai.sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.mapel.nama.localeCompare(b.mapel.nama, 'id'))
  status.sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.mapel.nama.localeCompare(b.mapel.nama, 'id'))

  return { tp, nilai, status }
}