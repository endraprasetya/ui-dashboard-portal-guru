/** Sapaan kolom tanda tangan pembimbing Rapor HQ, berdasarkan kolom `role` di `users`. */

import { normNamaPembimbing } from '@/lib/niy-pembimbing'

export const LABEL_PEMBIMBING_USTADZ = 'Ustadz Pembimbing'
export const LABEL_PEMBIMBING_USTADZAH = 'Ustadzah Pembimbing'
export const LABEL_PEMBIMBING_UMUM = 'Pembimbing'
export const LABEL_PENGAMPU_HAFALAN = "Pengampu Hafalan Al Qur'an"

/** Nama ustadzah pembimbing HQ (cocokkan via `normNamaPembimbing`, termasuk variasi gelar). */
const NAMA_USTADZAH_PEMBIMBING_HQ = [
  'Aisyah Fithri',
  'Ambar Novitasari, S.Pd.',
  'Asiyah',
  'Dewi Nurmalasari',
  'Dewi Nur Malasari',
  'Dian Aprilia Kartikaningrum',
  'Dwi Mei Supianti, S.Pd.',
  'Erni Fasichah, S.Pd.',
  'Haura Nurul Firdaus',
  'Ima Karmila Karim, S.Pd.I',
  'Imilda, S.Si.',
  "Mustami'ah",
  'Nia Zahrotun Niam, S.Pd.',
  'Novitasari, S.Sos.',
  'Riskha Fatmaningrum, S.Pd.',
  'Rita Fatmawati',
  'Shabrina Silmi',
  'Siswati, S.Pd.',
  'Suginem, S.Pd.',
  'Titik Retno Palupi, A.Md.Kes.',
  'Titik Retno Palupi, A.Md.Kes',
  'Titik Retno Palupi, A.Md.',
  'Wiwin Sri Rejeki, A.Ma',
] as const

const NORM_NAMA_USTADZAH_PEMBIMBING = new Set(
  NAMA_USTADZAH_PEMBIMBING_HQ.map((nama) => normNamaPembimbing(nama)).filter(Boolean),
)

/** Deteksi pembimbing perempuan dari nama/gelar (tanpa mengubah `target_id` siswa). */
export function pembimbingPerempuanDariNama(nama?: string | null) {
  const norm = normNamaPembimbing(String(nama || ''))
  if (!norm) return false
  if (norm.includes('qomariyah')) return true
  if (/\bustadzah\b/.test(norm)) return true
  if (NORM_NAMA_USTADZAH_PEMBIMBING.has(norm)) return true
  for (const kunci of NORM_NAMA_USTADZAH_PEMBIMBING) {
    if (kunci.length < 8) continue
    if (norm === kunci || norm.includes(kunci) || kunci.includes(norm)) return true
  }
  return false
}

export function labelPembimbingDariRoleDanNama(role: unknown, nama?: string | null): string {
  const teksRole = teksRoleInternal(role)
  if (/\bustadzah\b/i.test(teksRole)) return LABEL_PEMBIMBING_USTADZAH
  if (pembimbingPerempuanDariNama(nama)) return LABEL_PEMBIMBING_USTADZAH
  if (/\bustadz\b/i.test(teksRole)) return LABEL_PEMBIMBING_USTADZ
  return labelPembimbingDariRole(role)
}

/** Jabatan di kolom kanan Rapor HQ: ustadz/ustadzah bila peran diketahui, selain itu pengampu hafalan. */
export function labelPengampuRaporHq(label?: string | null, namaPembimbing?: string | null) {
  const dariRoleNama = labelPembimbingDariRoleDanNama(label, namaPembimbing)
  if (dariRoleNama === LABEL_PEMBIMBING_USTADZAH || dariRoleNama === LABEL_PEMBIMBING_USTADZ) {
    return dariRoleNama
  }
  const teks = String(label || '').trim()
  if (/ustadzah/i.test(teks)) return LABEL_PEMBIMBING_USTADZAH
  if (/\bustadz\b/i.test(teks)) return LABEL_PEMBIMBING_USTADZ
  return LABEL_PENGAMPU_HAFALAN
}

function teksRoleInternal(nilai: unknown) {
  if (Array.isArray(nilai)) return nilai.map((item) => String(item ?? '').trim()).filter(Boolean).join(' ')
  const mentah = String(nilai ?? '').trim()
  if (mentah.startsWith('[') && mentah.endsWith(']')) {
    try {
      const parsed = JSON.parse(mentah)
      if (Array.isArray(parsed)) return parsed.map((item) => String(item ?? '').trim()).filter(Boolean).join(' ')
    } catch {
      /* role teks biasa */
    }
  }
  return mentah
}

export function labelPembimbingDariRole(role: unknown): string {
  const teks = teksRoleInternal(role)
  if (/\bustadzah\b/i.test(teks)) return LABEL_PEMBIMBING_USTADZAH
  if (/\bustadz\b/i.test(teks)) return LABEL_PEMBIMBING_USTADZ
  return LABEL_PEMBIMBING_USTADZ
}

export function labelPembimbingDariDaftarPeran(daftar: unknown[]): string {
  const unik = [...new Set(daftar.map(labelPembimbingDariRole))]
  if (unik.length === 0) return LABEL_PEMBIMBING_USTADZ
  if (unik.length === 1) return unik[0]
  const adaUstadzah = unik.includes(LABEL_PEMBIMBING_USTADZAH)
  const adaUstadz = unik.includes(LABEL_PEMBIMBING_USTADZ)
  if (adaUstadzah && !adaUstadz) return LABEL_PEMBIMBING_USTADZAH
  if (adaUstadz && !adaUstadzah) return LABEL_PEMBIMBING_USTADZ
  return LABEL_PEMBIMBING_UMUM
}

export function roleDariSesiPengguna() {
  if (typeof window === 'undefined') return ''
  try {
    const mentah = window.localStorage.getItem('user_session')
    const user = mentah ? JSON.parse(mentah) : null
    return user?.role ?? ''
  } catch {
    return ''
  }
}
