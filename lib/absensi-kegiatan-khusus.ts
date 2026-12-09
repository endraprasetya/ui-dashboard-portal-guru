import { uploadFotoPresensi } from '@/lib/guru-bantu/storage'
import { kanonNamaUnit, unitDariAkun } from '@/lib/siswa'
import { supabase } from '@/lib/supabase'

export const TABEL_ABSENSI_KEGIATAN = 'absensi_kegiatan_khusus'
export const BUCKET_KEGIATAN_KHUSUS = 'absensi-kegiatan-khusus'

export const KATEGORI_KEGIATAN_KHUSUS = [
  'Kepanduan',
  'Ekstrakurikuler',
  'Les Bimbel',
  'Lembur',
  'Rapat Khusus',
  'Perjalanan Dinas',
  'Jam Pengganti',
] as const

export type KategoriKegiatanKhusus = (typeof KATEGORI_KEGIATAN_KHUSUS)[number]

export const JP_BIMBEL = [1, 2, 3, 4, 5] as const
export const MENIT_AWAL_PER_JP_BIMBEL = 40

export type DetailJamBimbel = {
  user_id: string
  nama_guru: string
  tanggal: string
  jam_pelajaran: number[]
  jumlah_jp: number
  menit_per_jp: number
  total_menit: number
  tanda_tangan: string
}

export type BarisKegiatanKhusus = {
  id: string
  user_id: string
  nip_niy: string
  nama_guru: string
  unit: string
  kategori: string
  tanggal_kegiatan: string
  jam_mulai: string
  jam_selesai: string
  durasi_menit: number | null
  total_menit: number | null
  jam_pelajaran: number[]
  tanda_tangan: string
  detail_jam_bimbel: DetailJamBimbel | null
  uraian: string
  foto_selfie_url: string
  created_at: string
}

export type IdentitasKegiatan = {
  userId: string
  nipNiy: string
  nama: string
  unit: string
  role: string
}

const PESAN_TABEL =
  'Tabel absensi_kegiatan_khusus belum ada. Jalankan skrip supabase/absensi-kegiatan-khusus.sql di SQL Editor Supabase.'

export function lihatSemuaKegiatan(role?: string | null) {
  const peran = String(role || '').toLowerCase()
  return peran.includes('kepala') || peran.includes('kepsek') || peran.includes('admin')
}

export function identitasKegiatan(user?: Record<string, unknown> | null): IdentitasKegiatan {
  const sumber = user || {}
  return {
    userId: String(sumber.target_id || sumber.username || sumber.id_user || '').trim(),
    nipNiy: String(sumber.niy || sumber.nip || sumber.nip_niy || sumber.username || '').trim(),
    nama: String(sumber.nama_lengkap || sumber.nama || sumber.username || '').trim(),
    unit: kanonNamaUnit(unitDariAkun(sumber as { unit?: string | null; sekolah?: string | null })) || unitDariAkun(sumber as { unit?: string | null }),
    role: String(sumber.role || '').trim(),
  }
}

export function jamSekarang() {
  const sekarang = new Date()
  const jam = String(sekarang.getHours()).padStart(2, '0')
  const menit = String(sekarang.getMinutes()).padStart(2, '0')
  return `${jam}:${menit}`
}

export function durasiMenitDariJam(mulai: string, selesai: string) {
  const keMenit = (nilai: string) => {
    const cocok = String(nilai || '').trim().match(/^(\d{1,2}):(\d{2})/)
    if (!cocok) return null
    const jam = Number(cocok[1])
    const menit = Number(cocok[2])
    if (jam > 23 || menit > 59) return null
    return jam * 60 + menit
  }
  const awal = keMenit(mulai)
  const akhir = keMenit(selesai)
  if (awal == null || akhir == null) return null
  const selisih = akhir >= awal ? akhir - awal : akhir + 24 * 60 - awal
  return selisih
}

function kolomHilang(pesan: string) {
  return /column|schema cache|total_menit|detail_jam_bimbel|jam_pelajaran|tanda_tangan|jumlah_jp|menit_per_jp/i.test(pesan)
}

function daftarJp(nilai: unknown) {
  const sumber = Array.isArray(nilai) ? nilai : []
  return [...new Set(sumber.map((item) => Number(item)).filter((item) => item >= 1 && item <= 5))].sort((a, b) => a - b)
}

function bacaDetailBimbel(nilai: unknown, baris?: Record<string, unknown>): DetailJamBimbel | null {
  const sumber = nilai && typeof nilai === 'object' ? (nilai as Partial<DetailJamBimbel> & { jp?: Array<{ jp?: number }> }) : null
  const dariJson = daftarJp(sumber?.jam_pelajaran)
  const dariLama = daftarJp((sumber?.jp || []).map((item) => item.jp))
  const dariKolom = daftarJp(baris?.jam_pelajaran)
  const jam = dariJson.length ? dariJson : dariLama.length ? dariLama : dariKolom
  if (!jam.length && !String(sumber?.tanda_tangan || baris?.tanda_tangan || '').trim()) return null
  const menitPerJp = Number(sumber?.menit_per_jp) || Number(baris?.menit_per_jp) || 0
  const jumlah = jam.length || Number(sumber?.jumlah_jp) || Number(baris?.jumlah_jp) || 0
  const total = Number(sumber?.total_menit) || Number(baris?.total_menit) || totalMenitBimbel(jumlah, menitPerJp)
  return {
    user_id: String(sumber?.user_id || baris?.user_id || ''),
    nama_guru: String(sumber?.nama_guru || baris?.nama_guru || ''),
    tanggal: String(sumber?.tanggal || baris?.tanggal_kegiatan || '').slice(0, 10),
    jam_pelajaran: jam,
    jumlah_jp: jumlah,
    menit_per_jp: menitPerJp,
    total_menit: total,
    tanda_tangan: String(sumber?.tanda_tangan || baris?.tanda_tangan || ''),
  }
}

export function totalMenitBimbel(jumlahJp: number, menitPerJp: number) {
  const jp = Math.round(Number(jumlahJp) || 0)
  const menit = Math.round(Number(menitPerJp) || 0)
  if (jp < 1 || menit < 1) return 0
  return jp * menit
}

export function susunDetailBimbel(input: {
  userId: string
  nama: string
  tanggal: string
  jamPelajaran: number[]
  menitPerJp: number
  tandaTangan: string
}): DetailJamBimbel | null {
  const jam = daftarJp(input.jamPelajaran)
  const menit = Math.round(Number(input.menitPerJp) || 0)
  const tanda = String(input.tandaTangan || '').trim()
  if (!jam.length || menit < 1 || !tanda.startsWith('data:image')) return null
  return {
    user_id: input.userId,
    nama_guru: input.nama,
    tanggal: input.tanggal,
    jam_pelajaran: jam,
    jumlah_jp: jam.length,
    menit_per_jp: menit,
    total_menit: totalMenitBimbel(jam.length, menit),
    tanda_tangan: tanda,
  }
}

export function detailBimbelLengkap(detail: DetailJamBimbel | null | undefined) {
  if (!detail) return false
  const jam = daftarJp(detail.jam_pelajaran)
  if (!jam.length || jam.length > JP_BIMBEL.length || detail.menit_per_jp < 1) return false
  if (detail.jumlah_jp !== jam.length) return false
  if (detail.total_menit !== totalMenitBimbel(jam.length, detail.menit_per_jp)) return false
  return detail.tanda_tangan.trim().startsWith('data:image')
}

function tabelBelumAda(pesan: string) {
  return /absensi_kegiatan_khusus|could not find the table|does not exist|42P01|PGRST205/i.test(pesan) && !/column/i.test(pesan)
}

function petakan(row: Record<string, unknown>): BarisKegiatanKhusus {
  const durasi = Number(row.durasi_menit)
  const totalMentah = row.total_menit
  const total = totalMentah == null || totalMentah === '' ? null : Number(totalMentah)
  return {
    id: String(row.id || ''),
    user_id: String(row.user_id || ''),
    nip_niy: String(row.nip_niy || ''),
    nama_guru: String(row.nama_guru || ''),
    unit: String(row.unit || ''),
    kategori: String(row.kategori || ''),
    tanggal_kegiatan: String(row.tanggal_kegiatan || '').slice(0, 10),
    jam_mulai: String(row.jam_mulai || ''),
    jam_selesai: String(row.jam_selesai || ''),
    durasi_menit: Number.isFinite(durasi) ? durasi : null,
    total_menit: total != null && Number.isFinite(total) ? total : null,
    jam_pelajaran: daftarJp(row.jam_pelajaran),
    tanda_tangan: String(row.tanda_tangan || ''),
    detail_jam_bimbel: bacaDetailBimbel(row.detail_jam_bimbel, row),
    uraian: String(row.uraian || ''),
    foto_selfie_url: String(row.foto_selfie_url || ''),
    created_at: String(row.created_at || ''),
  }
}

const KOLOM_KEGIATAN =
  'id,user_id,nip_niy,nama_guru,unit,kategori,tanggal_kegiatan,jam_mulai,jam_selesai,durasi_menit,total_menit,jumlah_jp,menit_per_jp,jam_pelajaran,tanda_tangan,detail_jam_bimbel,uraian,foto_selfie_url,created_at'
const KOLOM_KEGIATAN_DASAR =
  'id,user_id,nip_niy,nama_guru,unit,kategori,tanggal_kegiatan,jam_mulai,jam_selesai,durasi_menit,uraian,foto_selfie_url,created_at'

export async function muatKegiatanKhusus(opsi: {
  unit: string
  userId?: string
  semuaDiUnit?: boolean
  mode: 'harian' | 'bulanan'
  tanggal: string
  bulan: string
  kategori?: string
}): Promise<{ baris: BarisKegiatanKhusus[]; error: string | null }> {
  const unit = kanonNamaUnit(opsi.unit)
  if (!unit) return { baris: [], error: 'Unit akun belum terbaca.' }
  if (!opsi.semuaDiUnit && !opsi.userId) return { baris: [], error: 'Identitas guru belum terbaca dari sesi login.' }

  let query = supabase.from(TABEL_ABSENSI_KEGIATAN).select(KOLOM_KEGIATAN).eq('unit', unit)

  if (!opsi.semuaDiUnit && opsi.userId) query = query.eq('user_id', opsi.userId)
  if (opsi.kategori && opsi.kategori !== 'Semua') query = query.eq('kategori', opsi.kategori)

  if (opsi.mode === 'harian') {
    query = query.eq('tanggal_kegiatan', opsi.tanggal)
  } else {
    const [tahun, bulan] = opsi.bulan.split('-')
    const awal = `${tahun}-${bulan}-01`
    const akhirTanggal = new Date(Number(tahun), Number(bulan), 0).getDate()
    const akhir = `${tahun}-${bulan}-${String(akhirTanggal).padStart(2, '0')}`
    query = query.gte('tanggal_kegiatan', awal).lte('tanggal_kegiatan', akhir)
  }

  const { data, error } = await query.order('created_at', { ascending: false }).limit(500)
  if (error && kolomHilang(error.message || '')) {
    let cadangan = supabase.from(TABEL_ABSENSI_KEGIATAN).select(KOLOM_KEGIATAN_DASAR).eq('unit', unit)
    if (!opsi.semuaDiUnit && opsi.userId) cadangan = cadangan.eq('user_id', opsi.userId)
    if (opsi.kategori && opsi.kategori !== 'Semua') cadangan = cadangan.eq('kategori', opsi.kategori)
    if (opsi.mode === 'harian') cadangan = cadangan.eq('tanggal_kegiatan', opsi.tanggal)
    else {
      const [tahun, bulan] = opsi.bulan.split('-')
      const awal = `${tahun}-${bulan}-01`
      const akhirTanggal = new Date(Number(tahun), Number(bulan), 0).getDate()
      const akhir = `${tahun}-${bulan}-${String(akhirTanggal).padStart(2, '0')}`
      cadangan = cadangan.gte('tanggal_kegiatan', awal).lte('tanggal_kegiatan', akhir)
    }
    const ulang = await cadangan.order('created_at', { ascending: false }).limit(500)
    if (ulang.error) {
      if (tabelBelumAda(ulang.error.message || '')) return { baris: [], error: PESAN_TABEL }
      return { baris: [], error: ulang.error.message }
    }
    return { baris: (ulang.data || []).map((row) => petakan(row as Record<string, unknown>)), error: null }
  }
  if (error) {
    if (tabelBelumAda(error.message || '')) return { baris: [], error: PESAN_TABEL }
    return { baris: [], error: error.message }
  }
  return { baris: (data || []).map((row) => petakan(row as Record<string, unknown>)), error: null }
}

export async function simpanKegiatanKhusus(payload: {
  identitas: IdentitasKegiatan
  kategori: KategoriKegiatanKhusus
  tanggal: string
  jamMulai: string
  jamSelesai: string
  uraian: string
  foto: Blob | null
  detailBimbel?: DetailJamBimbel | null
}): Promise<{ error: string | null; peringatanFoto: string | null }> {
  const { identitas } = payload
  if (!identitas.userId) return { error: 'Sesi login tidak menyimpan identitas guru.', peringatanFoto: null }
  if (!identitas.unit) return { error: 'Unit akun belum terbaca. Presensi tidak dikirim.', peringatanFoto: null }
  if (!KATEGORI_KEGIATAN_KHUSUS.includes(payload.kategori)) {
    return { error: 'Pilih salah satu dari 7 kategori kegiatan.', peringatanFoto: null }
  }
  if (payload.kategori === 'Les Bimbel' && !detailBimbelLengkap(payload.detailBimbel)) {
    return { error: 'Lengkapi JP, menit, dan tanda tangan Les Bimbel sebelum menyimpan.', peringatanFoto: null }
  }

  const jamMulai = payload.jamMulai.trim() || jamSekarang()
  const jamSelesai = payload.jamSelesai.trim()
  const durasiJam = jamSelesai ? durasiMenitDariJam(jamMulai, jamSelesai) : null
  const totalBimbel = payload.kategori === 'Les Bimbel' ? payload.detailBimbel?.total_menit ?? null : null
  const durasi = totalBimbel && totalBimbel > 0 ? totalBimbel : durasiJam

  let fotoUrl = ''
  let peringatanFoto: string | null = null
  if (payload.foto) {
    try {
      fotoUrl = await uploadFotoPresensi(BUCKET_KEGIATAN_KHUSUS, identitas.userId || 'guru', 'selfie', payload.foto)
    } catch (error) {
      const pesan = error instanceof Error ? error.message : 'Foto selfie gagal diunggah.'
      peringatanFoto = `${pesan} Data kegiatan tetap disimpan tanpa tautan foto.`
    }
  }

  const dasar = {
    user_id: identitas.userId,
    nip_niy: identitas.nipNiy,
    nama_guru: identitas.nama,
    unit: identitas.unit,
    kategori: payload.kategori,
    tanggal_kegiatan: payload.tanggal,
    jam_mulai: jamMulai,
    jam_selesai: jamSelesai || null,
    durasi_menit: durasi,
    uraian: payload.uraian.trim() || null,
    foto_selfie_url: fotoUrl || null,
  }
  const lengkap = {
    ...dasar,
    total_menit: totalBimbel,
    jumlah_jp: payload.kategori === 'Les Bimbel' ? payload.detailBimbel?.jumlah_jp ?? null : null,
    menit_per_jp: payload.kategori === 'Les Bimbel' ? payload.detailBimbel?.menit_per_jp ?? null : null,
    jam_pelajaran: payload.kategori === 'Les Bimbel' ? payload.detailBimbel?.jam_pelajaran || [] : null,
    tanda_tangan: payload.kategori === 'Les Bimbel' ? payload.detailBimbel?.tanda_tangan || null : null,
    detail_jam_bimbel: payload.kategori === 'Les Bimbel' ? payload.detailBimbel : null,
  }

  let { error } = await supabase.from(TABEL_ABSENSI_KEGIATAN).insert([lengkap])
  if (error && kolomHilang(error.message || '') && payload.kategori !== 'Les Bimbel') {
    error = (await supabase.from(TABEL_ABSENSI_KEGIATAN).insert([dasar])).error
  }

  if (error) {
    if (tabelBelumAda(error.message || '')) return { error: PESAN_TABEL, peringatanFoto }
    if (kolomHilang(error.message || '')) {
      return {
        error:
          'Kolom Les Bimbel belum lengkap (jam_pelajaran, jumlah_jp, menit_per_jp, total_menit, tanda_tangan, detail_jam_bimbel). Jalankan supabase/migrations/20261209_absensi_kegiatan_bimbel_jam_pengganti.sql di Supabase SQL Editor, lalu kirim ulang.',
        peringatanFoto,
      }
    }
    return { error: error.message, peringatanFoto }
  }
  return { error: null, peringatanFoto }
}

export function ringkasKegiatan(baris: BarisKegiatanKhusus[]) {
  const menit = baris.reduce((jumlah, row) => {
    const bimbel = row.total_menit && row.total_menit > 0 ? row.total_menit : 0
    const durasi = row.durasi_menit && row.durasi_menit > 0 ? row.durasi_menit : 0
    return jumlah + (bimbel || durasi)
  }, 0)
  return { jumlah: baris.length, durasiMenit: menit }
}
