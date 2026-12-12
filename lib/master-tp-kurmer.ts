import { mapelKurmer, type MapelKurmer } from '@/lib/kkm-kurmer'
import { formatNilaiKurmer, type BarisNilaiKurmer, type FilterKurmer } from '@/lib/rapor-kurmer'
import { supabase } from '@/lib/supabase'
import { unitLogin } from '@/lib/siswa'

export const MAX_DESKRIPSI_TP = 150

export type MasterTpBaris = {
  urutan_tp: number
  kode_tp: string
  deskripsi_tp: string
}

function teks(value: unknown) {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
}

function tabelMasterTpBelumAda(error?: { code?: string; message?: string } | null) {
  const pesan = String(error?.message || '').toLowerCase()
  return (
    error?.code === 'PGRST205' ||
    error?.code === '42P01' ||
    (pesan.includes('master_tp') &&
      (pesan.includes('does not exist') || pesan.includes('could not find') || pesan.includes('schema cache')))
  )
}

export function kodeTpDariUrutan(n: number) {
  return `TP${n}`
}

export function masterTpKosong(jumlah: number): MasterTpBaris[] {
  const jumlahAman = Math.min(10, Math.max(1, jumlah))
  return Array.from({ length: jumlahAman }, (_, i) => ({
    urutan_tp: i + 1,
    kode_tp: kodeTpDariUrutan(i + 1),
    deskripsi_tp: '',
  }))
}

export function deskripsiTpTerisi(deskripsi: string) {
  return teks(deskripsi).length > 0
}

export function gabungMasterTp(jumlah: number, dariDb: MasterTpBaris[]): MasterTpBaris[] {
  const peta = new Map(dariDb.map((row) => [row.urutan_tp, row]))
  return masterTpKosong(jumlah).map((baris) => {
    const ada = peta.get(baris.urutan_tp)
    if (!ada) return baris
    return {
      urutan_tp: baris.urutan_tp,
      kode_tp: teks(ada.kode_tp) || baris.kode_tp,
      deskripsi_tp: teks(ada.deskripsi_tp).slice(0, MAX_DESKRIPSI_TP),
    }
  })
}

export function persenMasterTpTerisi(baris: MasterTpBaris[], jumlahTp: number) {
  const aktif = baris.slice(0, jumlahTp)
  if (aktif.length === 0) return 0
  const terisi = aktif.filter((row) => deskripsiTpTerisi(row.deskripsi_tp)).length
  return Math.round((terisi / aktif.length) * 100)
}

export async function fetchMasterTpKurmer(
  filter: FilterKurmer,
): Promise<{ baris: MasterTpBaris[]; error: string | null }> {
  const { data, error } = await supabase
    .from('master_tp')
    .select('urutan_tp,kode_tp,deskripsi_tp')
    .eq('tahun_ajaran', filter.tahunAjaran)
    .eq('semester', filter.semester)
    .eq('kelas', filter.kelas)
    .eq('mapel_id', filter.kodeMapel)
    .order('urutan_tp', { ascending: true })

  if (error) {
    if (tabelMasterTpBelumAda(error)) {
      return {
        baris: masterTpKosong(10),
        error: 'Tabel master_tp belum ada. Jalankan supabase/migrations/20261210_master_tp.sql di Supabase.',
      }
    }
    return { baris: masterTpKosong(10), error: error.message }
  }

  const dariDb: MasterTpBaris[] = (data || []).map((row) => ({
    urutan_tp: Number(row.urutan_tp),
    kode_tp: teks(row.kode_tp) || kodeTpDariUrutan(Number(row.urutan_tp)),
    deskripsi_tp: teks(row.deskripsi_tp).slice(0, MAX_DESKRIPSI_TP),
  }))
  return { baris: gabungMasterTp(10, dariDb), error: null }
}

export async function simpanMasterTpKurmer(
  filter: FilterKurmer,
  baris: MasterTpBaris[],
  jumlahTp: number,
  guru: string,
  currentUser?: { unit?: string; sekolah?: string } | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!filter.kelas || !filter.kodeMapel) {
    return { ok: false, error: 'Kelas dan mata pelajaran wajib dipilih.' }
  }
  const jumlah = Math.min(10, Math.max(1, jumlahTp))
  const unit = unitLogin(currentUser)
  const sekarang = new Date().toISOString()
  const payload = gabungMasterTp(jumlah, baris.slice(0, jumlah)).map((row) => ({
    tahun_ajaran: filter.tahunAjaran,
    semester: filter.semester,
    kelas: filter.kelas,
    mapel_id: filter.kodeMapel,
    urutan_tp: row.urutan_tp,
    kode_tp: row.kode_tp || kodeTpDariUrutan(row.urutan_tp),
    deskripsi_tp: teks(row.deskripsi_tp).slice(0, MAX_DESKRIPSI_TP),
    unit: unit || null,
    diperbarui_oleh: teks(guru) || null,
    updated_at: sekarang,
  }))

  const { error } = await supabase.from('master_tp').upsert(payload, {
    onConflict: 'tahun_ajaran,semester,kelas,mapel_id,urutan_tp',
  })

  if (error) {
    if (tabelMasterTpBelumAda(error)) {
      return {
        ok: false,
        error: 'Tabel master_tp belum ada. Jalankan supabase/migrations/20261210_master_tp.sql di Supabase.',
      }
    }
    return { ok: false, error: error.message }
  }
  return { ok: true }
}

/** Deskripsi capaian per mapel dari nilai TP tertinggi & terendah. */
export function deskripsiCapaianOtomatisMapel(
  nilaiTp: (number | null)[],
  master: MasterTpBaris[],
  namaMapel: string,
  jumlahTp: number,
): string {
  const nama = teks(namaMapel) || 'mata pelajaran'
  const pasangan: { urutan: number; nilai: number; deskripsi: string }[] = []
  for (let i = 0; i < jumlahTp; i++) {
    const nilai = nilaiTp[i]
    const deskripsi = teks(master[i]?.deskripsi_tp)
    if (nilai == null || !Number.isFinite(nilai) || !deskripsi) continue
    pasangan.push({ urutan: i + 1, nilai, deskripsi })
  }
  if (pasangan.length === 0) return ''
  if (pasangan.length === 1) {
    const s = pasangan[0]
    return `Pada ${nama}, capaian tercatat baik pada ${s.deskripsi} (TP${s.urutan}, nilai ${formatNilaiKurmer(s.nilai)}).`
  }
  let tertinggi = pasangan[0]
  let terendah = pasangan[0]
  for (const item of pasangan) {
    if (item.nilai > tertinggi.nilai) tertinggi = item
    if (item.nilai < terendah.nilai) terendah = item
  }
  if (tertinggi.nilai === terendah.nilai) {
    return `Pada ${nama}, capaian pada TP yang dinilai relatif merata (nilai ${formatNilaiKurmer(tertinggi.nilai)}).`
  }
  return `Pada ${nama}, penguasaan sangat baik pada ${tertinggi.deskripsi} (TP${tertinggi.urutan}, nilai ${formatNilaiKurmer(tertinggi.nilai)}) dan perlu bimbingan pada ${terendah.deskripsi} (TP${terendah.urutan}, nilai ${formatNilaiKurmer(terendah.nilai)}).`
}

export function susunDeskripsiCapaianRaporSiswa(
  nilaiSiswa: BarisNilaiKurmer[],
  masterPerMapel: Map<string, MasterTpBaris[]>,
  jumlahTpPerMapel: Map<string, number>,
  mapelAktif: MapelKurmer[],
): string {
  const baris: string[] = []
  for (const mapel of mapelAktif) {
    if (mapel.otomatis) continue
    const row = nilaiSiswa.find((item) => item.kode_mapel === mapel.kode)
    if (!row) continue
    const jumlah = jumlahTpPerMapel.get(mapel.kode) || row.jumlah_tp || 10
    const master = masterPerMapel.get(mapel.kode) || masterTpKosong(jumlah)
    const potong = deskripsiCapaianOtomatisMapel(row.tp, master, mapel.nama, jumlah)
    if (potong) baris.push(potong)
  }
  return baris.join('\n\n')
}

export type KunciMasterTp = `${string}::${string}`

export function kunciMasterTpMapel(kelas: string, mapelId: string): KunciMasterTp {
  return `${kelas}::${mapelId}`
}

export async function fetchMasterTpKonteksKelas(
  filter: Pick<FilterKurmer, 'kelas' | 'tahunAjaran' | 'semester'>,
): Promise<{ peta: Map<KunciMasterTp, MasterTpBaris[]>; error: string | null }> {
  const { data, error } = await supabase
    .from('master_tp')
    .select('kelas,mapel_id,urutan_tp,kode_tp,deskripsi_tp')
    .eq('tahun_ajaran', filter.tahunAjaran)
    .eq('semester', filter.semester)
    .eq('kelas', filter.kelas)
    .order('mapel_id', { ascending: true })
    .order('urutan_tp', { ascending: true })

  if (error) {
    if (tabelMasterTpBelumAda(error)) {
      return { peta: new Map(), error: 'Tabel master_tp belum tersedia.' }
    }
    return { peta: new Map(), error: error.message }
  }

  const mentah = new Map<KunciMasterTp, MasterTpBaris[]>()
  for (const row of data || []) {
    const mapelId = teks(row.mapel_id)
    const kelas = teks(row.kelas)
    if (!mapelId || !kelas) continue
    const kunci = kunciMasterTpMapel(kelas, mapelId)
    const daftar = mentah.get(kunci) || []
    daftar.push({
      urutan_tp: Number(row.urutan_tp),
      kode_tp: teks(row.kode_tp) || kodeTpDariUrutan(Number(row.urutan_tp)),
      deskripsi_tp: teks(row.deskripsi_tp).slice(0, MAX_DESKRIPSI_TP),
    })
    mentah.set(kunci, daftar)
  }
  const peta = new Map<KunciMasterTp, MasterTpBaris[]>()
  for (const [kunci, daftar] of mentah) {
    peta.set(kunci, gabungMasterTp(10, daftar))
  }
  return { peta, error: null }
}

export function namaMapelDariKode(kode: string) {
  return mapelKurmer(kode)?.nama || kode
}