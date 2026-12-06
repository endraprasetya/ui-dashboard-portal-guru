export const JILID_OPTIONS = [
  'At-Tartil Jilid 1',
  'At-Tartil Jilid 2',
  'At-Tartil Jilid 3',
  'At-Tartil Jilid 4',
  'At-Tartil Jilid 5',
  "Al-Qur'an (Talaqqi)",
] as const

export const JILID_UJIAN_OPTIONS = [
  'At-Tartil Jilid 1',
  'At-Tartil Jilid 2',
  'At-Tartil Jilid 3',
  'At-Tartil Jilid 4',
  'At-Tartil Jilid 5',
  "Al-Qur'an",
] as const

export const TARGET_QIROAH = [
  { kelas: 'Kelas 1', target: 'At Tartil 1-3' },
  { kelas: 'Kelas 2', target: 'At Tartil 4-5' },
  { kelas: 'Kelas 3 ke atas', target: 'Al-Quran' },
] as const

export function isYa(value: unknown) {
  const v = String(value ?? '')
    .trim()
    .toLowerCase()
  return v === 'ya' || v === 'true' || v === '1'
}

export function formatDateString(dateStr: string) {
  if (!dateStr) return '-'
  if (dateStr.includes('/')) return dateStr.split(' ')[0]
  try {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('id-ID')
  } catch {
    return dateStr
  }
}

export function parseCustomDate(dateStr: string) {
  if (!dateStr) return null
  try {
    if (dateStr.includes('/')) {
      const [datePart] = dateStr.split(' ')
      const [day, month, year] = datePart.split('/')
      return new Date(`${year}-${month}-${day}`)
    }
    return new Date(dateStr)
  } catch {
    return null
  }
}

export function formatCapaianQiroah(record: { jilid?: string; halaman?: string } | null) {
  if (!record) return null
  const jilid = record.jilid || '-'
  const halaman = record.halaman || '-'
  return `${jilid} · ${halaman}`
}

function teksQiroah(nilai: unknown) {
  return String(nilai ?? '').trim()
}

export function adaTugasRumahQiroah(nilai: unknown) {
  const raw = teksQiroah(nilai)
  return Boolean(raw && raw !== '-')
}

function angkaMateri(nilai: string): string[] {
  return nilai.match(/\d+/g) ?? []
}

function tokenMateri(nilai: string) {
  const abaikan = new Set([
    'halaman',
    'hal',
    'rumah',
    'lancarkan',
    'lancar',
    'tugas',
    'target',
    'mandiri',
    'jilid',
    'surah',
    'ayat',
    'baca',
    'bacalah',
    'ulangi',
    'tartil',
    'quran',
    'qur',
  ])
  return nilai
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token.length >= 4 && !abaikan.has(token))
}

export function tugasRumahQiroahSudahDikerjakan(
  record: { tugas_rumah?: unknown; status_setoran?: unknown } | null | undefined,
  setoranBerikutnya?: { jilid?: unknown; halaman?: unknown } | null,
) {
  const status = teksQiroah(record?.status_setoran).toLowerCase()
  if (status.includes('sudah')) return true
  if (!setoranBerikutnya || !adaTugasRumahQiroah(record?.tugas_rumah)) return false
  const tugas = teksQiroah(record?.tugas_rumah)
  const halaman = teksQiroah(setoranBerikutnya.halaman)
  const jilid = teksQiroah(setoranBerikutnya.jilid)
  const angkaTugas = angkaMateri(tugas)
  const angkaHalaman = angkaMateri(halaman)
  if (angkaTugas.length > 0 && angkaTugas.some((angka) => angkaHalaman.includes(angka))) return true
  const capaian = new Set(tokenMateri(`${jilid} ${halaman}`))
  return tokenMateri(tugas).some((token) => capaian.has(token))
}

export function cekTargetQiroahSiswa(kelas: string, capaianStr: string) {
  if (!capaianStr || !kelas) return false

  const klsNum = parseInt(kelas.toString().replace(/[^0-9]/g, ''), 10) || 0
  const teksCapaian = capaianStr.toLowerCase()

  let bobot = 0
  if (
    teksCapaian.includes('al quran') ||
    teksCapaian.includes('al-quran') ||
    teksCapaian.includes("al-qur'an") ||
    teksCapaian.includes("al qur'an") ||
    teksCapaian.includes('alquran') ||
    teksCapaian.includes('talaqqi')
  ) {
    bobot = 7
  } else if (teksCapaian.includes('jilid 6') || teksCapaian.includes('at tartil 6')) bobot = 6
  else if (teksCapaian.includes('jilid 5') || teksCapaian.includes('at tartil 5')) bobot = 5
  else if (teksCapaian.includes('jilid 4') || teksCapaian.includes('at tartil 4')) bobot = 4
  else if (teksCapaian.includes('jilid 3') || teksCapaian.includes('at tartil 3')) bobot = 3
  else if (teksCapaian.includes('jilid 2') || teksCapaian.includes('at tartil 2')) bobot = 2
  else if (teksCapaian.includes('jilid 1') || teksCapaian.includes('at tartil 1')) bobot = 1

  if (klsNum === 1) return bobot >= 1
  if (klsNum === 2) return bobot >= 4
  if (klsNum >= 3) return bobot >= 7
  return false
}

/** Tampilan predikat ujian (data lama “Maqbul” ditampilkan sebagai Mengulang). */
export function labelPredikatUjian(predikat?: string | null) {
  const p = String(predikat ?? '').trim()
  if (!p || p === '-') return '—'
  if (p.toLowerCase() === 'maqbul') return 'Mengulang'
  return p
}

export const URUTAN_JILID_KENAIKAN = [
  'At-Tartil Jilid 1',
  'At-Tartil Jilid 2',
  'At-Tartil Jilid 3',
  'At-Tartil Jilid 4',
  'At-Tartil Jilid 5',
  "Al-Qur'an",
] as const

function normalisasiJenjangJilid(nama: string): string {
  const s = String(nama || '').trim().replace(/\s+/g, ' ')
  if (!s) return ''
  const rendah = s.toLowerCase()
  if (rendah.includes('hafalan')) return 'Hafalan Mandiri'
  if (rendah.includes('qur') || rendah.includes('quran') || rendah.includes('talaqqi')) return "Al-Qur'an"
  const angka = s.match(/jilid\s*(\d+)/i)
  if (angka) return `At-Tartil Jilid ${angka[1]}`
  if (/at-tartil/i.test(s)) return s
  return s
}

function indeksUrutanJilid(nama: string) {
  const normal = normalisasiJenjangJilid(nama)
  if (!normal) return -1
  if (normal === "Al-Qur'an") return 5
  const angka = normal.match(/Jilid\s*(\d+)/i)
  if (angka) {
    const indeks = Number(angka[1]) - 1
    if (indeks >= 0 && indeks <= 4) return indeks
  }
  return URUTAN_JILID_KENAIKAN.findIndex((item) => item.toLowerCase() === normal.toLowerCase())
}

/** Jenjang sebelumnya dalam urutan kenaikan (untuk data lama / fallback). */
export function prevJilid(jilidDiujikan: string) {
  const indeks = indeksUrutanJilid(jilidDiujikan)
  if (indeks <= 0) return ''
  return URUTAN_JILID_KENAIKAN[indeks - 1]
}

export function nextJilid(jilidAsal: string) {
  const indeks = indeksUrutanJilid(jilidAsal)
  if (indeks < 0) return 'Lanjut'
  if (indeks >= URUTAN_JILID_KENAIKAN.length - 1) return 'Hafalan Mandiri'
  return URUTAN_JILID_KENAIKAN[indeks + 1]
}

export function pemetaanKenaikanJilid(jilidDiujikan?: string, jilidAsal?: string, jilidTujuan?: string) {
  const asalTersimpan = normalisasiJenjangJilid(jilidAsal || '')
  const tujuanTersimpan = normalisasiJenjangJilid(jilidTujuan || '')
  if (asalTersimpan && tujuanTersimpan && tujuanTersimpan !== 'Hafalan Mandiri') {
    return { asal: asalTersimpan, tujuan: tujuanTersimpan }
  }

  const diuji = normalisasiJenjangJilid(jilidDiujikan || '')
  /** Pilihan pengajuan: jilid yang diujikan = asal; target kenaikan = jenjang berikutnya. */
  if (diuji && diuji !== 'Hafalan Mandiri') {
    return { asal: diuji, tujuan: nextJilid(diuji) }
  }

  if (tujuanTersimpan && tujuanTersimpan !== 'Hafalan Mandiri') {
    return { asal: asalTersimpan || prevJilid(tujuanTersimpan), tujuan: tujuanTersimpan }
  }
  const asal = asalTersimpan
  return { asal, tujuan: asal ? nextJilid(asal) : '' }
}

export function labelRentangKenaikanJilid(jilidDiujikan?: string, jilidAsal?: string, jilidTujuan?: string) {
  const { asal, tujuan } = pemetaanKenaikanJilid(jilidDiujikan, jilidAsal, jilidTujuan)
  if (asal && tujuan) return `dari ${asal} ke ${tujuan}`
  if (tujuan) return tujuan
  if (asal) return asal
  return '—'
}

/** Aspek tajwid tidak dipakai pada ujian Jilid 1 dan Jilid 2. */
export function ujianTanpaTajwid(jilidDiujikan?: string, jilidTujuan?: string, jilidAsal?: string) {
  const diuji = normalisasiJenjangJilid(jilidDiujikan || jilidTujuan || jilidAsal)
  return diuji.includes('Jilid 1') || diuji.includes('Jilid 2')
}

/** Label tindak lanjut hasil ujian kenaikan jilid untuk kolom antrean/hasil. */
export function labelTindakLanjutKenaikanJilid(
  lulus: boolean,
  jilidAsal?: string,
  jilidTujuan?: string,
  jilidDiujikan?: string,
) {
  if (!lulus) return 'Mengulang / Remedial'
  const { tujuan } = pemetaanKenaikanJilid(jilidDiujikan, jilidAsal, jilidTujuan)
  if (!tujuan || tujuan === 'Lanjut') return 'Naik ke jilid berikutnya'
  return `Naik ke ${tujuan}`
}

export function hasPengujiRole(currentUser?: { role?: string } | null) {
  const role = String(currentUser?.role || '').toLowerCase()
  return role.includes('admin') || role.includes('penguji')
}

/** Akun Koordinator Qiroatul Qur'an (tab pemantauan, tanpa alur persetujuan penguji). */
export function hasKoordinatorQQRole(currentUser?: { role?: string } | null) {
  const role = String(currentUser?.role || '').toLowerCase().replace(/\s+/g, ' ')
  if (!role) return false
  if (role.includes('koordinator') && /qiro|qq|qur|qiroatul/.test(role)) return true
  if (role === 'koordinator qq' || role === 'koordinator qiroah') return true
  return false
}

export function teacherDisplayName(currentUser?: any) {
  return currentUser?.nama_lengkap || currentUser?.nama || currentUser?.username || 'Guru'
}

export function generateQiroahId() {
  return 'QR' + Math.floor(1000000000 + Math.random() * 9000000000)
}

export function generateUjianId() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `UJ-${stamp}`
}

export const PEMETAAN_PENGUJI_NOGOSARI = [
  { kelas: ['1A'], nama: 'Ali Wahyudin, S.Pd' },
  { kelas: ['1B'], nama: 'Haryono, S.Pd' },
  { kelas: ['2A', '2B'], nama: 'Andreas Haryanto, S.Pd' },
  { kelas: ['3A', '3B', '4A', '4B', '5A', '5B', '6A', '6B'], nama: 'Prasetyo, S.Pd' },
  { kelas: ['1C', '1D'], nama: 'Ambar Novitasari, S.Pd' },
  { kelas: ['2C', '2D'], nama: 'Asiyah' },
  { kelas: ['3C', '3D'], nama: 'Shabrina Silmi' },
  { kelas: ['4C', '4D', '5C', '5D', '6C', '6D'], nama: 'Dian Aprilia' },
] as const

export function normalKelas(kelas?: string) {
  return String(kelas || '')
    .toUpperCase()
    .replace(/KELAS/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^A-Z0-9]/g, '')
}

export function unitNogosari(unit?: string) {
  return String(unit || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .includes('nogosari')
}

export function pengujiUntukKelas(kelas?: string, unit?: string) {
  if (!unitNogosari(unit)) return ''
  const kunci = normalKelas(kelas)
  const found = PEMETAAN_PENGUJI_NOGOSARI.find((item) => item.kelas.some((nama) => normalKelas(nama) === kunci))
  return found?.nama || ''
}

function namaInti(value?: string) {
  return String(value || '')
    .toLowerCase()
    .replace(/,/g, ' ')
    .replace(/\bs\.?\s*pd\.?\s*i?\b/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function namaPengujiCocok(namaUser?: string, namaPenguji?: string) {
  const pengguna = namaInti(namaUser)
  const penguji = namaInti(namaPenguji)
  if (!pengguna || !penguji) return false
  if (pengguna === penguji) return true
  const pendek = pengguna.length < penguji.length ? pengguna : penguji
  const panjang = pengguna.length < penguji.length ? penguji : pengguna
  if (pendek.length < 4) return false
  return panjang.includes(pendek)
}

export function statusInti(status?: string) {
  return String(status || '')
    .split('|')[0]
    .trim()
    .toLowerCase()
}

export function waktuDariStatus(status?: string) {
  const jam = String(status || '')
    .split('|')[1]
    ?.trim()
  return jam && /^\d{2}:\d{2}/.test(jam) ? jam.slice(0, 5) : ''
}

export function statusDenganWaktu(waktu: string) {
  const jam = String(waktu || '').trim().slice(0, 5)
  return /^\d{2}:\d{2}$/.test(jam) ? `terjadwal|${jam}` : 'terjadwal'
}

export function menungguJadwal(status?: string) {
  const inti = statusInti(status)
  if (!inti || inti === '-') return true
  if (inti.includes('selesai') || inti.includes('terjadwal') || inti.includes('lulus') || inti.includes('batal')) return false
  return inti.includes('menunggu') || inti.includes('pengajuan') || inti.includes('diajukan') || inti.includes('antr') || inti.includes('antre')
}

export function sudahTerjadwal(status?: string) {
  const inti = statusInti(status)
  return inti === 'terjadwal' || inti.includes('terjadwal') || inti === 'dijadwalkan' || inti === 'sudah dijadwalkan'
}

export function labelStatusPengajuan(status?: string) {
  if (sudahTerjadwal(status)) return 'Terjadwal'
  if (menungguJadwal(status)) return 'Menunggu jadwal'
  if (statusInti(status) === 'selesai') return 'Selesai'
  return String(status || '-').split('|')[0]
}

function daftarPembimbing(value?: string) {
  return String(value || '')
    .split(/[,;]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function unitSama(unitUser?: string, unitBaris?: string) {
  const pengguna = String(unitUser || '').trim().toLowerCase()
  const baris = String(unitBaris || '').trim().toLowerCase()
  if (!pengguna || pengguna === 'semua unit') return true
  if (!baris) return false
  return pengguna === baris || baris.includes(pengguna) || pengguna.includes(baris)
}

export function pengujiEfektif(row: { kelas?: string; unit?: string; nama_penguji?: string }) {
  const mapped = pengujiUntukKelas(row.kelas, row.unit)
  const kunci = normalKelas(row.kelas)
  if (unitNogosari(row.unit) && (kunci === '1A' || kunci === '1B') && mapped) return mapped
  const tertulis = String(row.nama_penguji || '').trim()
  if (tertulis) return tertulis
  return mapped
}

export function untukPengampu(
  row: { diajukan_oleh?: string; unit?: string; id_pembimbing?: string },
  currentUser?: { nama_lengkap?: string; nama?: string; username?: string; unit?: string; target_id?: string } | null,
) {
  if (!currentUser) return false
  const target = String(currentUser.target_id || '').trim().toLowerCase()
  const pembimbing = daftarPembimbing(row.id_pembimbing).map((item) => item.toLowerCase())
  if (target && pembimbing.includes(target)) return true
  if (!namaPengujiCocok(teacherDisplayName(currentUser), row.diajukan_oleh)) return false
  return unitSama(currentUser.unit, row.unit)
}

export function barisUntukPenguji(
  row: { kelas?: string; unit?: string; nama_penguji?: string },
  currentUser?: { nama_lengkap?: string; nama?: string; username?: string; role?: string; unit?: string } | null,
) {
  if (!currentUser) return false
  const peran = String(currentUser.role || '').toLowerCase()
  const admin = peran.includes('admin')
  const namaUser = teacherDisplayName(currentUser)
  const namaBaris = pengujiEfektif(row)
  if (namaBaris && namaPengujiCocok(namaUser, namaBaris)) return true
  const unitUser = String(currentUser.unit || '').trim()
  if (!namaBaris && peran.includes('penguji') && unitUser && unitUser.toLowerCase() !== 'semua unit' && unitSama(unitUser, row.unit)) {
    return true
  }
  return admin
}

/** Bobot penilaian ujian kenaikan jilid (input aspek 0–100). */
export const BOBOT_UJIAN_QIROAH = {
  kelancaran: 0.3,
  makhraj: 0.25,
  harakat: 0.15,
  tajwid: 0.2,
  adab: 0.1,
} as const

/** Jilid 1–2 tanpa aspek tajwid: bobot tajwid diabaikan, skor dinormalisasi ke skala 0–100. */
export function hitungNilaiAkhirUjianQiroah(
  nilai: {
    kelancaran: number
    makhraj: number
    harakat: number
    tajwid?: number | null
    adab: number
  },
  opsi?: { tanpaTajwid?: boolean },
): number | null {
  const k = Number(nilai.kelancaran)
  const m = Number(nilai.makhraj)
  const h = Number(nilai.harakat)
  const a = Number(nilai.adab)
  if (![k, m, h, a].every((n) => Number.isFinite(n))) return null

  const tanpaTajwid = opsi?.tanpaTajwid ?? nilai.tajwid == null
  if (tanpaTajwid) {
    const bobot = BOBOT_UJIAN_QIROAH.kelancaran + BOBOT_UJIAN_QIROAH.makhraj + BOBOT_UJIAN_QIROAH.harakat + BOBOT_UJIAN_QIROAH.adab
    const jumlah =
      k * BOBOT_UJIAN_QIROAH.kelancaran +
      m * BOBOT_UJIAN_QIROAH.makhraj +
      h * BOBOT_UJIAN_QIROAH.harakat +
      a * BOBOT_UJIAN_QIROAH.adab
    return Math.round(jumlah / bobot)
  }

  const t = Number(nilai.tajwid)
  if (!Number.isFinite(t)) return null
  const jumlah =
    k * BOBOT_UJIAN_QIROAH.kelancaran +
    m * BOBOT_UJIAN_QIROAH.makhraj +
    h * BOBOT_UJIAN_QIROAH.harakat +
    t * BOBOT_UJIAN_QIROAH.tajwid +
    a * BOBOT_UJIAN_QIROAH.adab
  return Math.round(jumlah)
}
