/**
 * Kolom `setoran_qiroah` di Supabase (selaras mysql_schema.sql).
 * Jangan sertakan `kelas` — kolom itu hanya ada di tabel `siswa`.
 */
export const SETORAN_QIROAH_KOLOM_RINGKAS =
  'id_qiroah,tanggal,id_siswa,nama_siswa,unit,jilid,halaman,status,catatan,tugas_rumah,status_setoran,nilai,ustadz'

export const SETORAN_QIROAH_KOLOM_AGENDA =
  'id_qiroah,id_siswa,nama_siswa,tanggal,tugas_rumah,status_setoran,nilai,ustadz'

export const SETORAN_QIROAH_KOLOM_FORM =
  'id_qiroah,tanggal,unit,id_siswa,nama_siswa,ustadz,jilid,halaman,status,catatan,tugas_rumah,status_setoran,nilai,catatan_audio,murojaah_di_rumah,membaca_di_sekolah,murojaah_bersama_teman'