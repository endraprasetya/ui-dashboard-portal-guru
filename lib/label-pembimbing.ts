/** Sapaan kolom tanda tangan pembimbing Rapor HQ, berdasarkan kolom `role` di `users`. */

import { normNamaPembimbing } from '@/lib/niy-pembimbing'

export const LABEL_PEMBIMBING_USTADZ = 'Ustadz Pembimbing'
export const LABEL_PEMBIMBING_USTADZAH = 'Ustadzah Pembimbing'
export const LABEL_PEMBIMBING_UMUM = 'Pembimbing'
export const LABEL_PENGAMPU_HAFALAN = "Pengampu Hafalan Al Qur'an"

/** Jabatan di kolom kanan Rapor HQ: ustadz/ustadzah bila peran diketahui, selain itu pengampu hafalan. */
export function labelPengampuRaporHq(label?: string | null, namaPembimbing?: string | null) {
  const norm = normNamaPembimbing(String(namaPembimbing || ''))
  if (norm.includes('qomariyah')) return LABEL_PEMBIMBING_USTADZAH
  const teks = String(label || '').trim()
  if (/ustadzah/i.test(teks)) return LABEL_PEMBIMBING_USTADZAH
  if (/\bustadz\b/i.test(teks)) return LABEL_PEMBIMBING_USTADZ
  return LABEL_PENGAMPU_HAFALAN
}

function teksRole(nilai: unknown) {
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
  const teks = teksRole(role)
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
