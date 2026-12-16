export type RegistriSiswaPindah = {
  nisAngka: Set<string>
  nama: Set<string>
}

const NIS_PINDAH_STATIS = ['1831', '1891', '231831', '231851'] as const

const NAMA_PINDAH_STATIS = [
  'MUTHOHIROTUN RINDANG WARDANI',
  'Almayra Rusdiana Padma Winata',
  'Firzanah Aira Aathifah',
  'Khumaira Wardatu Shaliha',
  'Afif Abqari Rajendra',
] as const

export function angkaNisPindah(nilai?: string | null) {
  return String(nilai ?? '').replace(/\D/g, '')
}

export function normalNamaPindah(nama?: string | null) {
  return String(nama || '')
    .toLowerCase()
    .replace(/[`´']/g, "'")
    .replace(/["']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function namaSamaLonggar(a: string, b: string) {
  if (!a || !b) return false
  if (a === b) return true
  const kataA = a.split(/\s+/).filter(Boolean)
  const kataB = b.split(/\s+/).filter(Boolean)
  if (kataA.length >= 2 && kataB.length >= 2 && kataA[0] === kataB[0] && kataA[1] === kataB[1]) return true
  if (a.length >= 8 && b.length >= 8 && (a.includes(b) || b.includes(a))) return true
  return false
}

function cocokNisRegistri(registri: RegistriSiswaPindah, nis?: string | null) {
  const a = angkaNisPindah(nis)
  if (a.length < 3) return false
  if (registri.nisAngka.has(a)) return true
  for (const dikenal of registri.nisAngka) {
    if (a.endsWith(dikenal) || dikenal.endsWith(a)) return true
  }
  return false
}

function cocokNamaRegistri(registri: RegistriSiswaPindah, nama?: string | null) {
  const n = normalNamaPindah(nama)
  if (!n) return false
  if (registri.nama.has(n)) return true
  for (const dikenal of registri.nama) {
    if (namaSamaLonggar(n, dikenal)) return true
  }
  return false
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

/** Registri statis (fallback offline + sebelum migrasi Supabase dijalankan). */
export function registriStatisSiswaPindah(): RegistriSiswaPindah {
  const nisAngka = new Set<string>()
  for (const nis of NIS_PINDAH_STATIS) nisAngka.add(angkaNisPindah(nis))
  const nama = new Set(NAMA_PINDAH_STATIS.map((item) => normalNamaPindah(item)))
  return { nisAngka, nama }
}

export function gabungRegistriSiswaPindah(...daftar: RegistriSiswaPindah[]): RegistriSiswaPindah {
  const nisAngka = new Set<string>()
  const nama = new Set<string>()
  for (const item of daftar) {
    for (const n of item.nisAngka) nisAngka.add(n)
    for (const n of item.nama) nama.add(n)
  }
  return { nisAngka, nama }
}

/**
 * Siswa dianggap pindah jika tercatat di registri (statis/DB) atau status/keterangan siswa memuat "pindah"
 * untuk nama yang sudah dikenal di arsip.
 */
export function cocokSiswaPindah(
  registri: RegistriSiswaPindah,
  input: { nis?: string | null; nama?: string | null; kelas?: string | null; unit?: string | null },
  barisSiswa?: {
    status?: string | null
    keterangan?: string | null
    catatan?: string | null
    nama_siswa?: string | null
  },
) {
  if (cocokNisRegistri(registri, input.nis)) return true
  if (cocokNamaRegistri(registri, input.nama || barisSiswa?.nama_siswa)) return true
  const nisNorm = angkaNisPindah(input.nis)
  if (nisNorm === '1891' && normalNamaPindah(input.nama) === 'muhammad') return true

  if (/\bpindah\b/i.test(teksStatusPindah(barisSiswa))) {
    const namaUpper = String(input.nama || barisSiswa?.nama_siswa || '').toUpperCase()
    if (
      namaUpper.includes('MUTHOHIROTUN') ||
      namaUpper.includes('ALMAYRA') ||
      namaUpper.includes('FIRZANAH') ||
      namaUpper.includes('KHUMAIRA') ||
      namaUpper.includes('AFIF ABQARI')
    ) {
      return true
    }
  }
  return false
}

export function siswaPindahDariKeuangan(
  registri: RegistriSiswaPindah,
  baris: { nis: string; nama: string; kelas?: string },
) {
  return cocokSiswaPindah(registri, { nis: baris.nis, nama: baris.nama, kelas: baris.kelas })
}

/** Siswa tidak aktif atau tercatat pindah — dikecualikan dari tunggakan operasional kepsek (follow-up, dsb.). */
export function siswaDikecualikanTunggakanOperasionalKepsek(
  registri: RegistriSiswaPindah,
  baris: { nis: string; nama: string; kelas?: string; aktif?: boolean },
) {
  if (baris.aktif === false) return true
  return siswaPindahDariKeuangan(registri, baris)
}