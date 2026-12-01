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
  'Jam Tambahan',
] as const

export type KategoriKegiatanKhusus = (typeof KATEGORI_KEGIATAN_KHUSUS)[number]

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

function tabelBelumAda(pesan: string) {
  return /absensi_kegiatan_khusus|schema cache|could not find the table|does not exist|42P01|PGRST205/i.test(pesan)
}

function petakan(row: Record<string, unknown>): BarisKegiatanKhusus {
  const durasi = Number(row.durasi_menit)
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
    uraian: String(row.uraian || ''),
    foto_selfie_url: String(row.foto_selfie_url || ''),
    created_at: String(row.created_at || ''),
  }
}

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

  let query = supabase
    .from(TABEL_ABSENSI_KEGIATAN)
    .select(
      'id,user_id,nip_niy,nama_guru,unit,kategori,tanggal_kegiatan,jam_mulai,jam_selesai,durasi_menit,uraian,foto_selfie_url,created_at',
    )
    .eq('unit', unit)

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
}): Promise<{ error: string | null; peringatanFoto: string | null }> {
  const { identitas } = payload
  if (!identitas.userId) return { error: 'Sesi login tidak menyimpan identitas guru.', peringatanFoto: null }
  if (!identitas.unit) return { error: 'Unit akun belum terbaca. Presensi tidak dikirim.', peringatanFoto: null }
  if (!KATEGORI_KEGIATAN_KHUSUS.includes(payload.kategori)) {
    return { error: 'Pilih salah satu dari 7 kategori kegiatan.', peringatanFoto: null }
  }

  const jamMulai = payload.jamMulai.trim() || jamSekarang()
  const jamSelesai = payload.jamSelesai.trim()
  const durasi = jamSelesai ? durasiMenitDariJam(jamMulai, jamSelesai) : null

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

  const { error } = await supabase.from(TABEL_ABSENSI_KEGIATAN).insert([
    {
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
    },
  ])

  if (error) {
    if (tabelBelumAda(error.message || '')) return { error: PESAN_TABEL, peringatanFoto }
    return { error: error.message, peringatanFoto }
  }
  return { error: null, peringatanFoto }
}

export function ringkasKegiatan(baris: BarisKegiatanKhusus[]) {
  const menit = baris.reduce((jumlah, row) => jumlah + (row.durasi_menit && row.durasi_menit > 0 ? row.durasi_menit : 0), 0)
  return { jumlah: baris.length, durasiMenit: menit }
}
