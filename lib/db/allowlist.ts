/** Nama tabel yang diizinkan — sesuai `mysql_schema.sql`. */
export const ALLOWED_TABLES = new Set<string>([
  'users',
  'kelas',
  'siswa',
  'data_diri_siswa',
  'surah',
  'setting',
  'setoran_tahfidz',
  'setoran_qiroah',
  'pengajuan',
  'rekapan',
  'materi_ujian_tahfidz',
  'rapor_tahfidz_header',
  'rapor_tahfidz_detail',
  'rapor_kurmer_setelan',
  'rapor_kurmer_nilai',
  'rapor_kurmer_catatan',
  'jurnal_pembelajaran',
  'aturan_tertib_point',
  'tertib_point',
  'tabel_piket_guru',
  'absensi_guru_bantu',
  'perizinan_guru_bantu',
  'tabel_akun',
  'tabel_transaksi_kas',
  'tabel_anggaran',
  'tabel_pengajuan_keringanan',
  'pengaduan_wali_murid',
  'absensi_kegiatan_khusus',
])

export function assertAllowedTable(table: string): string {
  const name = table.trim()
  if (!ALLOWED_TABLES.has(name)) {
    throw dbError(`Tabel "${name}" tidak diizinkan`, 'PGRST205')
  }
  return name
}

export function dbError(message: string, code: string) {
  const err = new Error(message) as Error & { code: string }
  err.code = code
  return err
}

const COLUMN_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/

export function assertColumnName(column: string): string {
  const name = column.trim()
  if (!COLUMN_RE.test(name)) {
    throw dbError(`Nama kolom tidak valid: "${column}"`, 'PGRST204')
  }
  return name
}

export function parseSelectColumns(spec?: string): string[] | '*' {
  if (!spec || spec.trim() === '' || spec.trim() === '*') return '*'
  return spec.split(',').map((part) => assertColumnName(part.trim()))
}