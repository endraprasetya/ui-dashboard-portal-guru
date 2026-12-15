import {
  ROMBEL_EKSTRA_4_6,
  tahunAjaranEkstra,
  dalamCakupanEkstra,
  genderSiswaDariKelas,
  jenjangDariKelas,
  kegiatanCocokGender,
  kelasCocokFilter,
  predikatNilaiEkstra,
  type GenderEkstra,
  type GenderKegiatan,
  type KegiatanEkstra,
  type StatusAbsensiEkstra,
} from '@/lib/ekstrakurikuler'
import { rombelQueryEkstra } from '@/lib/peta-wali-kelas-pengaduan'
import { normalKelas } from '@/lib/qiroah'
import { nisDariBaris } from '@/lib/siswa-kelas-aktif'
import { unitCocok, unitLogin, unitSama } from '@/lib/siswa'
import { supabase } from '@/lib/supabase'

export type SiswaEkstra = {
  nis: string
  nama_siswa: string
  kelas: string
  unit: string
  gender: GenderEkstra | null
}

export type PesertaEkstra = {
  id: string
  ekstra_id: string
  nis: string
  kelas: string
  wajib: boolean
}

export type MateriEkstra = {
  id: string
  ekstra_id: string
  tanggal: string
  topik: string
  ringkasan: string
}

export type PenilaianEkstra = {
  nis: string
  nilai_praktek: number | null
  predikat: string
  keterangan: string
}

type ModeSkema = 'legacy' | 'produksi'

let modeSkema: ModeSkema = 'legacy'

function teks(value: unknown) {
  return String(value ?? '').trim()
}

function nisNorm(value: unknown) {
  return teks(value)
}

function galatKolom(error?: { message?: string; code?: string } | null) {
  if (error?.code === '42703') return true
  return /column|schema cache|does not exist/i.test(String(error?.message || '')) && !/relation/i.test(String(error?.message || ''))
}

function tabelBelumAda(error?: { code?: string; message?: string } | null) {
  if (error?.code === '42703') return false
  const pesan = String(error?.message || '').toLowerCase()
  return (
    error?.code === 'PGRST205' ||
    error?.code === '42P01' ||
    (pesan.includes('relation') && pesan.includes('does not exist'))
  )
}

function deteksiModeDariBaris(row: Record<string, unknown>): ModeSkema {
  if ('kode_ekstra' in row || 'nama_ekstra' in row) return 'produksi'
  return 'legacy'
}

function kolomIdKegiatan(): 'kegiatan_id' | 'ekstra_id' {
  return modeSkema === 'produksi' ? 'kegiatan_id' : 'ekstra_id'
}

function onConflictKegiatanNis() {
  return modeSkema === 'produksi' ? 'kegiatan_id,nis' : 'ekstra_id,nis'
}

function onConflictAbsensi() {
  return modeSkema === 'produksi' ? 'kegiatan_id,tanggal_pertemuan,nis' : 'ekstra_id,tanggal,nis'
}

function idKegiatanDariBaris(row: Record<string, unknown>, fallbackId?: string) {
  return teks(row.kegiatan_id ?? row.ekstra_id ?? fallbackId)
}

function normalGenderKegiatan(value: unknown): GenderKegiatan {
  const g = teks(value).toLowerCase()
  if (g === 'putra' || g === 'l' || g === 'lakilaki') return 'putra'
  if (g === 'putri' || g === 'p' || g === 'perempuan') return 'putri'
  return 'keduanya'
}

function barisKegiatan(row: Record<string, unknown>): KegiatanEkstra {
  const kodeMentah = teks(row.kode ?? row.kode_ekstra ?? row.slug).toLowerCase()
  return {
    id: teks(row.id),
    kode: kodeMentah.replace(/\s+/g, '_'),
    nama: teks(row.nama ?? row.nama_ekstra ?? row.nama_kegiatan),
    gender: normalGenderKegiatan(row.gender ?? row.kategori_gender ?? row.jenis_kelamin),
    wajib: Boolean(row.wajib ?? row.wajib_semua ?? row.wajib_diikuti),
    urutan: Number(row.urutan ?? row.urut) || 0,
  }
}

function urutkanKegiatan(a: KegiatanEkstra, b: KegiatanEkstra) {
  if (a.urutan !== b.urutan) return a.urutan - b.urutan
  return a.nama.localeCompare(b.nama, 'id')
}

function statusDariDb(raw: unknown): StatusAbsensiEkstra {
  const k = teks(raw).toLowerCase()
  if (k === 'tidak hadir' || k === 'tanpa keterangan') return 'alfa'
  if (k === 'hadir' || k === 'izin' || k === 'sakit' || k === 'alfa') return k
  return 'alfa'
}

function statusKeDb(status: StatusAbsensiEkstra) {
  if (modeSkema === 'produksi') {
    const label: Record<StatusAbsensiEkstra, string> = {
      hadir: 'Hadir',
      izin: 'Izin',
      sakit: 'Sakit',
      alfa: 'Alfa',
    }
    return label[status]
  }
  return status
}

function kepanduanUntukSiswa(kegiatan: KegiatanEkstra[], siswa: SiswaEkstra) {
  const wajib = kegiatan.filter((k) => k.wajib || /kepanduan/i.test(k.kode) || /kepanduan/i.test(k.nama))
  return wajib.find((k) => kegiatanCocokGender(k, siswa.gender)) ?? null
}

async function queryEqKegiatan<T extends { error: { message?: string; code?: string } | null }>(
  ekstraId: string,
  panggil: (kolom: 'kegiatan_id' | 'ekstra_id') => Promise<T>,
): Promise<T> {
  let kolom = kolomIdKegiatan()
  let hasil = await panggil(kolom)
  if (hasil.error && galatKolom(hasil.error)) {
    kolom = kolom === 'kegiatan_id' ? 'ekstra_id' : 'kegiatan_id'
    modeSkema = kolom === 'kegiatan_id' ? 'produksi' : 'legacy'
    hasil = await panggil(kolom)
  }
  return hasil
}

export async function fetchKegiatanEkstra(): Promise<{ data: KegiatanEkstra[]; error: string | null }> {
  const { data, error } = await supabase.from('ekstra_kegiatan').select('*')

  if (error) {
    if (tabelBelumAda(error)) {
      return { data: [], error: 'Tabel ekstrakurikuler belum dapat diakses. Periksa RLS/grant di Supabase.' }
    }
    return { data: [], error: error.message || 'Gagal memuat kegiatan ekstra.' }
  }

  const mentah = (data || []) as Record<string, unknown>[]
  if (mentah[0]) modeSkema = deteksiModeDariBaris(mentah[0])

  const baris = mentah
    .map((row) => barisKegiatan(row))
    .filter((row) => row.id && row.nama)
    .filter((row) => {
      const sumber = mentah.find((r) => teks(r.id) === row.id)
      if (sumber && 'aktif' in sumber && sumber.aktif === false) return false
      return true
    })
    .sort(urutkanKegiatan)

  return { data: baris, error: null }
}

const KOLOM_SISWA_EKSTRA = 'id_siswa,nis,nama_siswa,kelas,unit'

function rombelUntukQuery(filterKelas: string, currentUser?: { unit?: string; sekolah?: string } | null) {
  const dariPeta = rombelQueryEkstra(currentUser, filterKelas)
  if (dariPeta.length > 0) return dariPeta
  const f = normalKelas(filterKelas)
  if (f && f !== 'semua' && dalamCakupanEkstra(f)) return [f]
  if (filterKelas === 'semua' || !filterKelas) return [...ROMBEL_EKSTRA_4_6]
  if (/^\d$/.test(filterKelas)) {
    const jenjang = Number(filterKelas)
    return ROMBEL_EKSTRA_4_6.filter((r) => jenjangDariKelas(r) === jenjang)
  }
  return dalamCakupanEkstra(filterKelas) ? [f] : []
}

async function fetchSiswaRombelSupabase(kelas: string[], unit?: string) {
  if (kelas.length === 0) return { rows: [] as Record<string, unknown>[], error: null as string | null }
  let query = supabase
    .from('siswa')
    .select(KOLOM_SISWA_EKSTRA)
    .in('kelas', kelas)
    .not('kelas', 'ilike', '%Alumni%')
    .order('nama_siswa', { ascending: true })
  const { data, error } = await query
  if (error) return { rows: [], error: error.message || 'Gagal memuat siswa.' }
  let rows = (data || []) as Record<string, unknown>[]
  if (unit) rows = rows.filter((row) => unitSama(unit, teks(row.unit)))
  return { rows, error: null }
}

export async function fetchSiswaEkstra(
  filterKelas: string,
  currentUser?: { unit?: string; sekolah?: string } | null,
): Promise<{ data: SiswaEkstra[]; error: string | null }> {
  const unit = unitLogin(currentUser)
  const kelas = rombelUntukQuery(filterKelas, currentUser)
  const { rows, error } = await fetchSiswaRombelSupabase(kelas, unit)
  if (error) return { data: [], error }

  const hasil = rows
    .map((row) => {
      const kunciNis = nisNorm(nisDariBaris({ nis: row.nis, id_siswa: row.id_siswa }))
      const kelasBaris = normalKelas(teks(row.kelas))
      return {
        nis: kunciNis,
        nama_siswa: teks(row.nama_siswa),
        kelas: kelasBaris,
        unit: teks(row.unit),
        gender: genderSiswaDariKelas(kelasBaris),
      }
    })
    .filter((row) => row.nis && dalamCakupanEkstra(row.kelas) && kelasCocokFilter(row.kelas, filterKelas))
    .sort(
      (a, b) =>
        normalKelas(a.kelas).localeCompare(normalKelas(b.kelas), 'id', { numeric: true }) ||
        a.nama_siswa.localeCompare(b.nama_siswa, 'id'),
    )

  return { data: hasil, error: null }
}

export async function fetchPesertaEkstra(ekstraId: string, filterKelas: string, unit?: string) {
  const hasil = await queryEqKegiatan(ekstraId, (kolom) =>
    supabase.from('ekstra_peserta').select('*').eq(kolom, ekstraId),
  )

  const { data, error } = hasil

  if (error) {
    if (tabelBelumAda(error)) return { data: [] as PesertaEkstra[], error: null }
    return { data: [] as PesertaEkstra[], error: error.message }
  }

  const baris = ((data || []) as Record<string, unknown>[])
    .filter((row) => unitCocok(unit, teks(row.unit) || undefined))
    .filter((row) => kelasCocokFilter(teks(row.kelas), filterKelas))
    .map((row) => ({
      id: teks(row.id),
      ekstra_id: idKegiatanDariBaris(row, ekstraId),
      nis: nisNorm(row.nis),
      kelas: teks(row.kelas),
      wajib: Boolean(row.wajib ?? row.status_wajib),
    }))

  return { data: baris, error: null }
}

async function upsertPesertaBaris(baris: Record<string, unknown>) {
  let { error } = await supabase.from('ekstra_peserta').upsert(baris, { onConflict: onConflictKegiatanNis() })
  if (error && /on conflict|constraint|does not exist/i.test(error.message || '')) {
    const kolom = kolomIdKegiatan()
    const nis = nisNorm(baris.nis)
    const kid = teks(baris[kolom])
    const { data: ada } = await supabase.from('ekstra_peserta').select('id').eq(kolom, kid).eq('nis', nis).maybeSingle()
    if (ada?.id) error = (await supabase.from('ekstra_peserta').update(baris).eq('id', ada.id)).error
    else error = (await supabase.from('ekstra_peserta').insert([baris])).error
  }
  return error
}

function barisPesertaUntukSimpan(input: {
  ekstraId: string
  siswa: SiswaEkstra
  unit?: string
  wajib: boolean
}) {
  const gender = input.siswa.gender ?? genderSiswaDariKelas(input.siswa.kelas)
  if (modeSkema === 'produksi') {
    return {
      kegiatan_id: input.ekstraId,
      nis: input.siswa.nis,
      kelas: input.siswa.kelas,
      unit: input.unit || input.siswa.unit || null,
      gender: gender || 'putra',
      status_wajib: input.wajib,
    }
  }
  return {
    ekstra_id: input.ekstraId,
    nis: input.siswa.nis,
    kelas: input.siswa.kelas,
    unit: input.unit || input.siswa.unit || null,
    wajib: input.wajib,
    tahun_ajaran: tahunAjaranEkstra(),
  }
}

export async function pastikanKepanduanWajib(
  siswa: SiswaEkstra[],
  kegiatan: KegiatanEkstra[],
  unit?: string,
) {
  if (siswa.length === 0) return { ok: true as const }

  let error: { message: string } | null = null
  for (const s of siswa) {
    const kepanduan = kepanduanUntukSiswa(kegiatan, s)
    if (!kepanduan) continue
    const baris = barisPesertaUntukSimpan({ ekstraId: kepanduan.id, siswa: s, unit, wajib: true })
    error = await upsertPesertaBaris(baris)
    if (error) break
  }

  if (error && tabelBelumAda(error)) return { ok: false as const, error: 'Tabel ekstra belum tersedia.' }
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export async function daftarkanPesertaEkstra(input: {
  ekstra: KegiatanEkstra
  siswa: SiswaEkstra
  unit?: string
}) {
  if (input.ekstra.wajib) {
    return { ok: false as const, error: 'Kegiatan wajib dikelola otomatis (Kepanduan).' }
  }
  if (!kegiatanCocokGender(input.ekstra, input.siswa.gender)) {
    return { ok: false as const, error: 'Kegiatan tidak sesuai gender siswa.' }
  }

  const baris = barisPesertaUntukSimpan({ ekstraId: input.ekstra.id, siswa: input.siswa, unit, wajib: false })
  const error = await upsertPesertaBaris(baris)
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export async function hapusPesertaEkstra(peserta: PesertaEkstra) {
  if (peserta.wajib) return { ok: false as const, error: 'Peserta wajib (Kepanduan) tidak dapat dilepas.' }
  const { error } = await supabase.from('ekstra_peserta').delete().eq('id', peserta.id)
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

function teksMateriRingkas(row: Record<string, unknown>) {
  return teks(row.ringkasan ?? row.deskripsi ?? row.deskripsi_materi ?? row.keterangan)
}

function tanggalMateriDariBaris(row: Record<string, unknown>) {
  return teks(row.tanggal ?? row.tanggal_materi).slice(0, 10)
}

function topikMateriDariBaris(row: Record<string, unknown>) {
  return teks(row.topik ?? row.judul ?? row.judul_materi)
}

export async function fetchMateriEkstra(ekstraId: string, _filterKelas: string, unit?: string) {
  const hasil = await queryEqKegiatan(ekstraId, (kolom) =>
    supabase.from('ekstra_materi').select('*').eq(kolom, ekstraId),
  )

  const { data, error } = hasil

  if (error) {
    if (tabelBelumAda(error)) return { data: [] as MateriEkstra[], error: null }
    return { data: [] as MateriEkstra[], error: error.message }
  }

  const baris = ((data || []) as Record<string, unknown>[])
    .filter((row) => unitCocok(unit, teks(row.unit) || undefined))
    .map((row) => ({
      id: teks(row.id),
      ekstra_id: idKegiatanDariBaris(row, ekstraId),
      tanggal: tanggalMateriDariBaris(row),
      topik: topikMateriDariBaris(row),
      ringkasan: teksMateriRingkas(row),
    }))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal))

  return { data: baris, error: null }
}

export async function simpanMateriEkstra(input: {
  id?: string
  ekstra_id: string
  tanggal: string
  topik: string
  ringkasan: string
  unit?: string
  pembuat?: string
  kelas?: string
}) {
  const sekarang = new Date().toISOString()
  const legacy = {
    ekstra_id: input.ekstra_id,
    tanggal: input.tanggal,
    topik: input.topik.slice(0, 200),
    ringkasan: input.ringkasan.slice(0, 2000),
    unit: input.unit || null,
    pembuat: input.pembuat || null,
    updated_at: sekarang,
  }
  const produksi = {
    kegiatan_id: input.ekstra_id,
    tanggal_materi: input.tanggal,
    judul_materi: input.topik.slice(0, 200),
    deskripsi_materi: input.ringkasan.slice(0, 2000) || null,
    unit: input.unit || null,
    kelas: input.kelas || null,
    updated_at: sekarang,
  }
  const inti = modeSkema === 'produksi' ? produksi : legacy

  if (input.id) {
    const { error } = await supabase.from('ekstra_materi').update(inti).eq('id', input.id)
    if (error) return { ok: false as const, error: error.message }
    return { ok: true as const }
  }

  let { error } = await supabase.from('ekstra_materi').insert([{ ...inti, created_at: sekarang }])
  if (error && galatKolom(error)) {
    const alternatif = modeSkema === 'produksi' ? legacy : produksi
    error = (await supabase.from('ekstra_materi').insert([{ ...alternatif, created_at: sekarang }])).error
    if (!error) modeSkema = modeSkema === 'produksi' ? 'legacy' : 'produksi'
  }
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export async function hapusMateriEkstra(id: string) {
  const { error } = await supabase.from('ekstra_materi').delete().eq('id', id)
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

export async function fetchAbsensiEkstra(ekstraId: string, tanggal: string, nisDaftar?: string[]) {
  async function muat(kolomTgl: 'tanggal' | 'tanggal_pertemuan') {
    return queryEqKegiatan(ekstraId, (kolom) =>
      supabase.from('ekstra_absensi').select('*').eq(kolom, ekstraId).eq(kolomTgl, tanggal),
    )
  }

  let hasil = await muat(modeSkema === 'produksi' ? 'tanggal_pertemuan' : 'tanggal')
  if (hasil.error && galatKolom(hasil.error)) {
    modeSkema = modeSkema === 'produksi' ? 'legacy' : 'produksi'
    hasil = await muat(modeSkema === 'produksi' ? 'tanggal_pertemuan' : 'tanggal')
  }

  const { data, error } = hasil

  if (error) {
    if (tabelBelumAda(error)) return { data: new Map<string, { status: StatusAbsensiEkstra; catatan: string }>(), error: null }
    return { data: new Map(), error: error.message }
  }

  const izin = nisDaftar ? new Set(nisDaftar) : null
  const peta = new Map<string, { status: StatusAbsensiEkstra; catatan: string }>()
  for (const row of (data || []) as Record<string, unknown>[]) {
    const nis = nisNorm(row.nis)
    if (izin && !izin.has(nis)) continue
    peta.set(nis, {
      status: statusDariDb(row.status ?? row.status_kehadiran),
      catatan: teks(row.catatan),
    })
  }
  return { data: peta, error: null }
}

export async function simpanAbsensiEkstraBatch(input: {
  ekstra_id: string
  tanggal: string
  unit?: string
  baris: { nis: string; status: StatusAbsensiEkstra; catatan?: string }[]
}) {
  if (input.baris.length === 0) return { ok: true as const }

  const payload = input.baris.map((row) => {
    if (modeSkema === 'produksi') {
      return {
        kegiatan_id: input.ekstra_id,
        tanggal_pertemuan: input.tanggal,
        nis: nisNorm(row.nis),
        status_kehadiran: statusKeDb(row.status),
        unit: input.unit || null,
        keterangan: teks(row.catatan).slice(0, 500) || null,
      }
    }
    return {
      ekstra_id: input.ekstra_id,
      tanggal: input.tanggal,
      nis: nisNorm(row.nis),
      status: row.status,
      unit: input.unit || null,
      catatan: teks(row.catatan).slice(0, 500),
    }
  })

  let { error } = await supabase.from('ekstra_absensi').upsert(payload, { onConflict: onConflictAbsensi() })
  if (error && /on conflict|constraint|column/i.test(error.message || '')) {
    for (const row of payload) {
      error = await upsertAbsensiSatu(row as Record<string, unknown>)
      if (error) break
    }
  }

  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

async function upsertAbsensiSatu(row: Record<string, unknown>) {
  const kolom = kolomIdKegiatan()
  const kolomTgl = modeSkema === 'produksi' ? 'tanggal_pertemuan' : 'tanggal'
  const kid = teks(row[kolom])
  const nis = nisNorm(row.nis)
  const tgl = teks(row[kolomTgl])
  const { data: ada } = await supabase
    .from('ekstra_absensi')
    .select('id')
    .eq(kolom, kid)
    .eq(kolomTgl, tgl)
    .eq('nis', nis)
    .maybeSingle()
  if (ada?.id) return (await supabase.from('ekstra_absensi').update(row).eq('id', ada.id)).error
  return (await supabase.from('ekstra_absensi').insert([row])).error
}

export async function fetchPenilaianEkstra(ekstraId: string, nisDaftar?: string[]) {
  const hasil = await queryEqKegiatan(ekstraId, (kolom) =>
    supabase.from('ekstra_penilaian').select('*').eq(kolom, ekstraId),
  )

  const { data, error } = hasil

  if (error) {
    if (tabelBelumAda(error)) return { data: new Map<string, PenilaianEkstra>(), error: null }
    return { data: new Map(), error: error.message }
  }

  const izin = nisDaftar ? new Set(nisDaftar) : null
  const peta = new Map<string, PenilaianEkstra>()
  for (const row of (data || []) as Record<string, unknown>[]) {
    const nis = nisNorm(row.nis)
    if (izin && !izin.has(nis)) continue
    const nilaiMentah = row.nilai_praktek ?? row.nilai ?? row.nilai_praktik
    peta.set(nis, {
      nis,
      nilai_praktek: nilaiMentah == null ? null : Number(nilaiMentah),
      predikat: teks(row.predikat),
      keterangan: teks(row.keterangan ?? row.catatan),
    })
  }
  return { data: peta, error: null }
}

export async function simpanPenilaianEkstra(input: {
  ekstra_id: string
  nis: string
  nilai_praktek: number | null
  keterangan: string
  unit?: string
}) {
  const predikat = predikatNilaiEkstra(input.nilai_praktek)
  const sekarang = new Date().toISOString()
  const legacy = {
    ekstra_id: input.ekstra_id,
    nis: nisNorm(input.nis),
    nilai_praktek: input.nilai_praktek,
    predikat: predikat || null,
    keterangan: input.keterangan.slice(0, 2000),
    unit: input.unit || null,
    updated_at: sekarang,
  }
  const produksi = {
    kegiatan_id: input.ekstra_id,
    nis: nisNorm(input.nis),
    nilai_praktek: input.nilai_praktek,
    predikat: predikat || null,
    keterangan: input.keterangan.slice(0, 2000) || null,
    unit: input.unit || null,
    updated_at: sekarang,
  }
  const inti = modeSkema === 'produksi' ? produksi : legacy

  let { error } = await supabase.from('ekstra_penilaian').upsert(inti, { onConflict: onConflictKegiatanNis() })
  if (error && galatKolom(error)) {
    const alternatif = modeSkema === 'produksi' ? legacy : produksi
    error = (await supabase.from('ekstra_penilaian').upsert(alternatif, { onConflict: onConflictKegiatanNis() })).error
    if (!error) modeSkema = modeSkema === 'produksi' ? 'legacy' : 'produksi'
  }
  if (error && /on conflict|constraint/i.test(error.message || '')) {
    const kolom = kolomIdKegiatan()
    const { data: ada } = await supabase
      .from('ekstra_penilaian')
      .select('id')
      .eq(kolom, teks(inti[kolom as keyof typeof inti]))
      .eq('nis', inti.nis)
      .maybeSingle()
    if (ada?.id) error = (await supabase.from('ekstra_penilaian').update(inti).eq('id', ada.id)).error
    else error = (await supabase.from('ekstra_penilaian').insert([inti])).error
  }

  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}