-- Kolom profil opsional akun Portal Guru.
-- Jalankan di Supabase SQL Editor. Kolom boleh kosong.

alter table public.users add column if not exists email text;
alter table public.users add column if not exists no_wa text;
alter table public.users add column if not exists alamat_rumah text;

notify pgrst, 'reload schema';
