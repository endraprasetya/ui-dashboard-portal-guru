import { supabase } from '@/lib/supabase'
import { unitLogin, unitSama } from '@/lib/siswa'
import {
  angkaNisPindah,
  gabungRegistriSiswaPindah,
  normalNamaPindah,
  registriStatisSiswaPindah,
  type RegistriSiswaPindah,
} from '@/lib/siswa-pindah-cocok'

export type { RegistriSiswaPindah } from '@/lib/siswa-pindah-cocok'
export {
  angkaNisPindah,
  cocokSiswaPindah,
  normalNamaPindah,
  registriStatisSiswaPindah,
  siswaPindahDariKeuangan,
  siswaDikecualikanTunggakanOperasionalKepsek,
} from '@/lib/siswa-pindah-cocok'

export type BarisSiswaPindah = {
  id?: string
  nama: string
  nis?: string | null
  nisn?: string | null
  kelas?: string | null
  jenis_kelamin?: string | null
  tanggal_pindah?: string | null
  sd_tujuan?: string | null
  unit?: string | null
  keterangan?: string | null
}

function registriDariBarisPindah(baris: BarisSiswaPindah[]): RegistriSiswaPindah {
  const nisAngka = new Set<string>()
  const nama = new Set<string>()
  for (const row of baris) {
    const digit = angkaNisPindah(row.nis)
    if (digit.length >= 3) nisAngka.add(digit)
    const n = normalNamaPindah(row.nama)
    if (n) nama.add(n)
  }
  return { nisAngka, nama }
}

function unitCocok(unitBaris?: string | null, unitFilter?: string) {
  const filter = unitLogin(unitFilter || '')
  if (!filter) return true
  return unitSama(unitBaris, filter)
}

function teksStatusPindah(row?: {
  status?: string | null
  keterangan?: string | null
  catatan?: string | null
  nama_siswa?: string | null
}) {
  if (!row) return ''
  return [row.status, row.keterangan, row.catatan, row.nama_siswa].map((item) => String(item || '')).join(' ')
}

let cacheRegistri: { kunci: string; diambil: number; data: RegistriSiswaPindah } | null = null
const TTL_MS = 60_000

async function muatBarisSiswaPindah(unit?: string): Promise<BarisSiswaPindah[]> {
  let query = supabase
    .from('siswa_pindah')
    .select('id,nama,nis,nisn,kelas,jenis_kelamin,tanggal_pindah,sd_tujuan,unit,keterangan')
    .order('nama', { ascending: true })
  const unitAktif = unitLogin(unit || '')
  if (unitAktif) query = query.ilike('unit', `%${unitAktif.replace(/[%_]/g, '')}%`)

  const { data, error } = await query
  if (error) {
    if (error.code === 'PGRST205' || error.message?.includes('siswa_pindah')) return []
    console.error('siswa_pindah', error.message)
    return []
  }
  return (data || []) as BarisSiswaPindah[]
}

async function muatSiswaBertandaPindah(unit?: string) {
  const kolom = 'nis,id_siswa,nama_siswa,kelas,unit,status,keterangan,catatan'
  let query = supabase.from('siswa').select(kolom).or('status.ilike.%pindah%,keterangan.ilike.%pindah%,catatan.ilike.%pindah%')
  const unitAktif = unitLogin(unit || '')
  if (unitAktif) query = query.ilike('unit', `%${unitAktif.replace(/[%_]/g, '')}%`)
  const { data, error } = await query.limit(500)
  if (error) return []
  return (data || []) as {
    nis?: string | null
    id_siswa?: string | null
    nama_siswa?: string | null
    kelas?: string | null
    unit?: string | null
    status?: string | null
    keterangan?: string | null
    catatan?: string | null
  }[]
}

/** Registri gabungan (statis + Supabase) untuk modul keuangan/syarat ASAS. */
export async function muatRegistriSiswaPindah(unit?: string): Promise<RegistriSiswaPindah> {
  const kunci = unitLogin(unit || '') || '_semua'
  const kini = Date.now()
  if (cacheRegistri && cacheRegistri.kunci === kunci && kini - cacheRegistri.diambil < TTL_MS) {
    return cacheRegistri.data
  }

  const [arsip, bertanda] = await Promise.all([muatBarisSiswaPindah(unit), muatSiswaBertandaPindah(unit)])
  const dariArsip = registriDariBarisPindah(arsip.filter((row) => unitCocok(row.unit, unit)))
  const dariSiswa: RegistriSiswaPindah = { nisAngka: new Set(), nama: new Set() }
  for (const row of bertanda) {
    if (!unitCocok(row.unit, unit)) continue
    const nis = angkaNisPindah(row.nis || row.id_siswa)
    if (nis.length >= 3) dariSiswa.nisAngka.add(nis)
    const n = normalNamaPindah(row.nama_siswa)
    if (n && /\bpindah\b/i.test(teksStatusPindah(row))) dariSiswa.nama.add(n)
  }

  const gabung = gabungRegistriSiswaPindah(registriStatisSiswaPindah(), dariArsip, dariSiswa)
  cacheRegistri = { kunci, diambil: kini, data: gabung }
  return gabung
}

export function kosongkanCacheRegistriSiswaPindah() {
  cacheRegistri = null
}