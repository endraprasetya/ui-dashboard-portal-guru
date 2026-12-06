import { supabase } from '@/lib/supabase'
import { TABEL_HEADER_RAPOR, periodeAjaranSekarang } from '@/lib/rapor-tahfidz-nilai'
import { adalahKepalaSekolah } from '@/lib/kepala-sekolah'
import { normalKelas, teacherDisplayName } from '@/lib/qiroah'
import { muatKirimRaporHq, type JenisCatatanPemeriksaHq, type KirimRaporHq } from '@/lib/rapor-hq-kirim'
import { adalahKelasPutriHq, kelasTampilHq } from '@/lib/pemeriksa-hq'
import { kanonNamaUnit, unitSama } from '@/lib/siswa'

export const PILIHAN_ASESMEN_RAPOR_HQ = [
  { kode: 'ASTS I', label: 'ASTS 1' },
  { kode: 'ASAS', label: 'ASAS' },
  { kode: 'ASTS II', label: 'ASTS 2' },
  { kode: 'ASAT', label: 'ASAT' },
] as const

export type KodeAsesmenRaporHq = (typeof PILIHAN_ASESMEN_RAPOR_HQ)[number]['kode']

export type BarisPemantauanRaporHq = {
  namaGuru: string
  kelas: string
  status: 'Sudah Menyetorkan' | 'Belum Menyetorkan'
  siswaMasuk: number
  siswaTotal: number
}

export type KirimanRaporHqMentah = {
  idSiswa: string
  asesmen: string
  kelas: string
  diperiksaHq?: boolean
  pemeriksaNama?: string
  diperiksaPada?: string
  jenisCatatan?: JenisCatatanPemeriksaHq
}

export type DataMentahRaporHq = {
  tahunAjaran: string
  semester: string
  guruKelas: { guruId: string; namaGuru: string; kelas: string; idSiswa: string[] }[]
  headerNilai: { id_siswa: string; jenis_asesmen: string; nilai_akhir: number | null }[]
  kiriman: KirimanRaporHqMentah[]
}

export type RingkasRaporHq = {
  asesmen: KodeAsesmenRaporHq
  sudah: number
  belum: number
  total: number
  siswaSudah: number
  kelasSudah: string[]
  siswaDiperiksaHq: number
  /** Penilaian yang sudah diperiksa dan dikonfirmasi siap cetak. */
  hqSiapCetak: number
  /** Penilaian yang sudah diperiksa dengan catatan revisi. */
  hqRevisi: number
  /** Kiriman yang belum ditandai diperiksa. */
  hqMenungguPeriksa: number
  /** Putri kelas C/D menunggu pemeriksaan Ustadzah Ambar. */
  putriMenungguPeriksa: number
}

export type SiswaBinaanUnit = {
  id_siswa: string
  kelas: string
  id_pembimbing?: string | null
}

export function normalAsesmen(teks: string) {
  const k = String(teks || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
  if (k.includes('ASTS II') || k.includes('ASTS 2') || k.includes('TENGAH SEMESTER II')) return 'ASTS II'
  if (k.includes('ASTS I') || k.includes('ASTS 1') || k.includes('TENGAH SEMESTER I') || k === 'ASTS') return 'ASTS I'
  if (k === 'ASAT' || k.includes('AKHIR TAHUN')) return 'ASAT'
  if (k === 'ASAS' || k.includes('AKHIR SEMESTER')) return 'ASAS'
  return k
}

export function asesmenSama(asesmenA: string, asesmenB: string) {
  return normalAsesmen(asesmenA) === normalAsesmen(asesmenB)
}

function sudahMenyetorkan(nilai: number | null | undefined) {
  return nilai != null && Number.isFinite(Number(nilai))
}

export function kumpulanSiswaMasuk(mentah: DataMentahRaporHq, asesmen: KodeAsesmenRaporHq) {
  const kode = normalAsesmen(asesmen)
  const ids = new Set<string>()
  for (const row of mentah.kiriman || []) {
    if (normalAsesmen(row.asesmen) === kode && row.idSiswa) ids.add(row.idSiswa)
  }
  for (const row of mentah.headerNilai) {
    if (normalAsesmen(row.jenis_asesmen) !== kode) continue
    if (sudahMenyetorkan(row.nilai_akhir)) ids.add(String(row.id_siswa))
  }
  return ids
}

export function pilihAsesmenRaporHq(mentah: DataMentahRaporHq): KodeAsesmenRaporHq {
  let dariKirim: KodeAsesmenRaporHq = 'ASTS I'
  let jumlahKirim = 0
  for (const item of PILIHAN_ASESMEN_RAPOR_HQ) {
    const jumlah = (mentah.kiriman || []).filter((row) => normalAsesmen(row.asesmen) === item.kode).length
    if (jumlah > jumlahKirim) {
      jumlahKirim = jumlah
      dariKirim = item.kode
    }
  }
  if (jumlahKirim > 0) return dariKirim

  let dariNilai: KodeAsesmenRaporHq = 'ASTS I'
  let jumlahNilai = 0
  for (const item of PILIHAN_ASESMEN_RAPOR_HQ) {
    const jumlah = kumpulanSiswaMasuk(mentah, item.kode).size
    if (jumlah > jumlahNilai) {
      jumlahNilai = jumlah
      dariNilai = item.kode
    }
  }
  return dariNilai
}

export function hitungPemantauanRaporHq(mentah: DataMentahRaporHq, asesmen: KodeAsesmenRaporHq): BarisPemantauanRaporHq[] {
  const masuk = kumpulanSiswaMasuk(mentah, asesmen)
  const baris: BarisPemantauanRaporHq[] = []
  for (const blok of mentah.guruKelas) {
    if (blok.idSiswa.length === 0) continue
    const siswaMasuk = blok.idSiswa.filter((id) => masuk.has(id)).length
    baris.push({
      namaGuru: blok.namaGuru,
      kelas: blok.kelas,
      siswaMasuk,
      siswaTotal: blok.idSiswa.length,
      status: siswaMasuk === blok.idSiswa.length ? 'Sudah Menyetorkan' : 'Belum Menyetorkan',
    })
  }
  return baris.sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.namaGuru.localeCompare(b.namaGuru, 'id'))
}

export function kelasDariKiriman(mentah: DataMentahRaporHq, asesmen: KodeAsesmenRaporHq) {
  const kode = normalAsesmen(asesmen)
  return (mentah.kiriman || []).filter((row) => normalAsesmen(row.asesmen) === kode && row.kelas).map((row) => row.kelas)
}

export function jumlahDiperiksaHq(mentah: DataMentahRaporHq, asesmen: KodeAsesmenRaporHq) {
  const kode = normalAsesmen(asesmen)
  return (mentah.kiriman || []).filter((row) => row.diperiksaHq && normalAsesmen(row.asesmen) === kode).length
}

export function ringkasanPemeriksaanHqKiriman(mentah: DataMentahRaporHq, asesmen: KodeAsesmenRaporHq) {
  const kode = normalAsesmen(asesmen)
  const milik = (mentah.kiriman || []).filter((row) => normalAsesmen(row.asesmen) === kode)
  const diperiksa = milik.filter((row) => row.diperiksaHq)
  const putri = (row: KirimanRaporHqMentah) => adalahKelasPutriHq(row.kelas)
  return {
    hqSiapCetak: diperiksa.filter((row) => row.jenisCatatan === 'konfirmasi').length,
    hqRevisi: diperiksa.filter((row) => row.jenisCatatan === 'revisi').length,
    hqMenungguPeriksa: milik.filter((row) => !row.diperiksaHq).length,
    putriMenungguPeriksa: milik.filter((row) => !row.diperiksaHq && putri(row)).length,
  }
}

/**
 * Gabungkan kiriman guru (hq_kirim) dengan siswa yang nilainya sudah masuk di header rapor
 * agar kelas termasuk 1A tampil di filter & daftar pemeriksaan Kepsek.
 */
function kelasKanonicalHq(
  id: string,
  meta: Map<string, { kelas: string; namaGuru: string; guruId: string }>,
  kirimanMentah: Map<string, KirimanRaporHqMentah>,
  petaNama: Map<string, { nama: string; kelas: string }>,
  kelasKirim?: string,
) {
  const m = meta.get(id)
  const km = kirimanMentah.get(id)
  const sn = petaNama.get(id)
  const kandidat = [m?.kelas, sn?.kelas, kelasTampilHq(km?.kelas), kelasTampilHq(kelasKirim)]
  for (const item of kandidat) {
    const tampil = kelasTampilHq(item)
    if (tampil && /^(\d+)([ABCD])$/i.test(normalKelas(tampil))) return tampil
  }
  return kelasTampilHq(m?.kelas) || kelasTampilHq(sn?.kelas) || kelasTampilHq(km?.kelas) || kelasTampilHq(kelasKirim) || ''
}

export async function daftarPemeriksaanHqLengkap(
  mentah: DataMentahRaporHq,
  asesmen: KodeAsesmenRaporHq,
  dariKirim: KirimRaporHq[],
): Promise<KirimRaporHq[]> {
  const { tahunAjaran, semester } = mentah
  const ids = kumpulanSiswaMasuk(mentah, asesmen)

  const meta = new Map<string, { kelas: string; namaGuru: string; guruId: string }>()
  for (const blok of mentah.guruKelas) {
    const kelas = kelasTampilHq(blok.kelas) || blok.kelas
    for (const id of blok.idSiswa) {
      if (!ids.has(id)) continue
      if (!meta.has(id)) meta.set(id, { kelas, namaGuru: blok.namaGuru, guruId: blok.guruId })
    }
  }

  const kirimanMentah = new Map<string, KirimanRaporHqMentah>()
  for (const row of mentah.kiriman || []) {
    if (!asesmenSama(row.asesmen, asesmen) || !ids.has(row.idSiswa)) continue
    kirimanMentah.set(row.idSiswa, row)
  }

  const petaNama = new Map<string, { nama: string; kelas: string }>()
  if (ids.size > 0) {
    const semuaId = [...ids]
    const ukuran = 80
    for (let i = 0; i < semuaId.length; i += ukuran) {
      const bagian = semuaId.slice(i, i + ukuran)
      const { data } = await supabase.from('siswa').select('id_siswa,nama_siswa,kelas').in('id_siswa', bagian)
      for (const baris of data || []) {
        petaNama.set(String(baris.id_siswa), {
          nama: String(baris.nama_siswa || '').trim(),
          kelas: kelasTampilHq(String(baris.kelas || '')),
        })
      }
    }
  }

  const peta = new Map<string, KirimRaporHq>()

  for (const row of dariKirim) {
    if (row.tahunAjaran !== tahunAjaran || row.semester !== semester) continue
    if (!asesmenSama(row.asesmen, asesmen)) continue
    if (!ids.has(row.idSiswa)) continue
    const kelas = kelasKanonicalHq(row.idSiswa, meta, kirimanMentah, petaNama, row.kelas)
    peta.set(row.idSiswa, {
      ...row,
      asesmen,
      kelas,
      namaGuru: row.namaGuru || meta.get(row.idSiswa)?.namaGuru || row.namaGuru,
      idGuru: row.idGuru || meta.get(row.idSiswa)?.guruId || row.idGuru,
      namaSiswa: row.namaSiswa || petaNama.get(row.idSiswa)?.nama || row.namaSiswa,
    })
  }

  for (const id of ids) {
    if (peta.has(id)) {
      const row = peta.get(id)!
      const kelas = kelasKanonicalHq(id, meta, kirimanMentah, petaNama, row.kelas)
      if (kelas && kelas !== row.kelas) peta.set(id, { ...row, kelas })
      continue
    }
    const m = meta.get(id)
    const km = kirimanMentah.get(id)
    const sn = petaNama.get(id)
    const diperiksa = Boolean(km?.diperiksaHq)
    const kelas = kelasKanonicalHq(id, meta, kirimanMentah, petaNama, km?.kelas)
    peta.set(id, {
      idSiswa: id,
      namaSiswa: sn?.nama || id,
      kelas,
      asesmen,
      tahunAjaran,
      semester,
      idGuru: m?.guruId || '',
      namaGuru: m?.namaGuru || '',
      materi: '',
      nilaiAkhir: null,
      predikat: '',
      status: 'Terkirim',
      catatanRevisi: '',
      jenisCatatan: km?.jenisCatatan || '',
      dikirimPada: '',
      diajukanPada: '',
      riwayatWaktu: [],
      diperbaruiPada: '',
      statusPemeriksa: diperiksa ? 'Diperiksa' : 'Belum',
      pemeriksaId: '',
      pemeriksaNama: km?.pemeriksaNama || '',
      diperiksaPada: km?.diperiksaPada || '',
      catatanOleh: '',
      catatanOlehId: '',
      catatanPada: '',
    })
  }

  return [...peta.values()].sort(
    (a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }) || a.namaSiswa.localeCompare(b.namaSiswa, 'id'),
  )
}

export function ringkasPemantauanRaporHq(
  baris: BarisPemantauanRaporHq[],
  asesmen: KodeAsesmenRaporHq,
  siswaSudah = 0,
  kelasKiriman: string[] = [],
  siswaDiperiksaHq = 0,
  pemeriksaan = { hqSiapCetak: 0, hqRevisi: 0, hqMenungguPeriksa: 0, putriMenungguPeriksa: 0 },
): RingkasRaporHq {
  const sudah = baris.filter((row) => row.status === 'Sudah Menyetorkan').length
  const kelasSudah = Array.from(
    new Set([...baris.filter((row) => row.siswaMasuk > 0).map((row) => row.kelas), ...kelasKiriman.filter(Boolean)]),
  ).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))
  return {
    asesmen,
    sudah,
    belum: baris.length - sudah,
    total: baris.length,
    siswaSudah,
    kelasSudah,
    siswaDiperiksaHq,
    ...pemeriksaan,
  }
}

export async function muatDataRaporHqKepsek(
  siswaUnit: SiswaBinaanUnit[],
  unit?: string,
): Promise<{ mentah: DataMentahRaporHq; catatan: string[] }> {
  const kunciUnit = kanonNamaUnit(unit) || String(unit || '').trim()
  const catatan: string[] = []
  const { tahunAjaran, semester } = periodeAjaranSekarang()
  const ids = siswaUnit.map((s) => s.id_siswa)
  const headerNilai: DataMentahRaporHq['headerNilai'] = []
  const idUnit = new Set(ids)

  if (ids.length) {
    const ukuran = 80
    for (let i = 0; i < ids.length; i += ukuran) {
      const bagian = ids.slice(i, i + ukuran)
      const { data, error } = await supabase
        .from(TABEL_HEADER_RAPOR)
        .select('id_siswa,jenis_asesmen,nilai_akhir')
        .eq('tahun_ajaran', tahunAjaran)
        .eq('semester', semester)
        .in('id_siswa', bagian)
      if (error) {
        catatan.push('Nilai Rapor HQ belum dapat dimuat.')
        break
      }
      for (const row of data || []) {
        headerNilai.push({
          id_siswa: String(row.id_siswa),
          jenis_asesmen: String(row.jenis_asesmen || ''),
          nilai_akhir: row.nilai_akhir == null ? null : Number(row.nilai_akhir),
        })
      }
    }
  }

  let permintaanGuru = supabase.from('users').select('target_id,username,nama_lengkap,unit,role').limit(500)
  if (kunciUnit) permintaanGuru = permintaanGuru.ilike('unit', `%${kunciUnit}%`)
  const { data: guru, error: galatGuru } = await permintaanGuru
  if (galatGuru) {
    catatan.push('Daftar guru untuk Rapor HQ belum dapat dimuat.')
    return { mentah: { tahunAjaran, semester, guruKelas: [], headerNilai, kiriman: [] }, catatan }
  }

  const kiriman: KirimanRaporHqMentah[] = []
  const hasilKirim = await muatKirimRaporHq()
  if (hasilKirim.error) catatan.push('Daftar rapor HQ yang dikirim guru belum dapat dimuat.')
  for (const row of hasilKirim.data) {
    if (row.tahunAjaran !== tahunAjaran || row.semester !== semester) continue
    if (idUnit.size > 0 && !idUnit.has(row.idSiswa)) continue
    kiriman.push({
      idSiswa: row.idSiswa,
      asesmen: row.asesmen,
      kelas: row.kelas,
      diperiksaHq: row.statusPemeriksa === 'Diperiksa' || Boolean(row.diperiksaPada),
      pemeriksaNama: row.pemeriksaNama,
      diperiksaPada: row.diperiksaPada,
      jenisCatatan: row.jenisCatatan,
    })
  }

  const kelasBinaan = (row: { target_id?: string; username?: string }) => {
    const id = String(row.target_id || row.username || '')
      .trim()
      .toUpperCase()
    if (!id) return new Map<string, string[]>()
    const peta = new Map<string, string[]>()
    for (const siswa of siswaUnit) {
      const pembimbing = String(siswa.id_pembimbing || '')
        .split(',')
        .map((item) => item.trim().toUpperCase())
      if (!pembimbing.includes(id)) continue
      const kelas = normalKelas(siswa.kelas)
      if (!kelas) continue
      const daftar = peta.get(kelas) || []
      daftar.push(siswa.id_siswa)
      peta.set(kelas, daftar)
    }
    return peta
  }

  const guruKelas: DataMentahRaporHq['guruKelas'] = []
  for (const row of guru || []) {
    if ((kunciUnit && !unitSama(row.unit, kunciUnit)) || adalahKepalaSekolah(row)) continue
    const guruId = String(row.target_id || row.username || '').trim().toUpperCase()
    if (!guruId) continue
    const namaGuru = teacherDisplayName(row)
    for (const [kelas, idSiswa] of kelasBinaan(row)) {
      guruKelas.push({ guruId, namaGuru, kelas, idSiswa: [...new Set(idSiswa)] })
    }
  }

  return {
    mentah: { tahunAjaran, semester, guruKelas, headerNilai, kiriman },
    catatan,
  }
}
