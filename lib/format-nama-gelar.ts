/** Normalisasi gelar pada nama penandatangan cetak (tanpa titik ganda). */
export function normalisasiGelarNama(nama?: string | null) {
  let s = String(nama ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return ''
  s = s.replace(/\s+,/g, ',')
  s = s.replace(/,(\S)/g, ', $1')

  s = s.replace(/\bS\.?\s*Pd\.?\s*I\.?\b/gi, 'S.Pd.I.')
  s = s.replace(/\bS\.?\s*Pd\.?\b(?!\s*I)/gi, 'S.Pd.')
  s = s.replace(/\bS\.?\s*Si\.?\b/gi, 'S.Si.')
  s = s.replace(/\bS\.?\s*Sos\.?\b/gi, 'S.Sos.')
  s = s.replace(/\bS\.?\s*Kom\.?\b/gi, 'S.Kom.')
  s = s.replace(/\bS\.?\s*Ag\.?\b/gi, 'S.Ag.')
  s = s.replace(/\bS\.?\s*Ds\.?\b/gi, 'S.Ds.')
  s = s.replace(/\bM\.?\s*Pd\.?\b/gi, 'M.Pd.')
  s = s.replace(/\bA\.?\s*Md\.?\s*Kes\.?\b/gi, 'A.Md.Kes.')
  s = s.replace(/\bA\.?\s*Md\.?\b/gi, 'A.Md.')
  s = s.replace(/\bA\.?\s*Ma\.?\b/gi, 'A.Ma.')
  s = s.replace(/\bB\.?\s*A\.?\b/gi, 'B.A.')
  s = s.replace(/\.{2,}/g, '.')
  s = s.replace(/,\s*,/g, ', ')
  return s.trim()
}