-- Kolom angka Nilai target Rapor HQ.
-- Aplikasi menulis dan membaca `rapor_tahfidz_header.nilai_target`.
-- Selama kolom ini belum ada, angka ikut tersimpan di `capaian_target`
-- sebagai penanda {{nilai_target:N}} dan tetap ditampilkan dari kalimat
-- "nilai target yang didapat N poin".

alter table public.rapor_tahfidz_header
  add column if not exists nilai_target numeric(6, 2);
