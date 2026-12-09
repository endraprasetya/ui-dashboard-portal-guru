-- Absensi Kegiatan Khusus — Portal Guru
-- Jalankan seluruh skrip di Supabase → SQL Editor.
-- Login portal memakai anon key (bukan Supabase Auth), jadi kebijakan
-- mengizinkan anon/authenticated. Penyaringan unit dan peran dilakukan
-- di aplikasi saat baca/tulis.

create table if not exists public.absensi_kegiatan_khusus (
  id uuid primary key default gen_random_uuid(),
  user_id text,
  nip_niy text,
  nama_guru text,
  unit text,
  kategori text not null,
  tanggal_kegiatan date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jam_mulai text,
  jam_selesai text,
  durasi_menit integer,
  uraian text,
  foto_selfie_url text,
  created_at timestamptz not null default now(),
  constraint absensi_kegiatan_khusus_kategori_chk check (
    kategori in (
      'Kepanduan',
      'Ekstrakurikuler',
      'Les Bimbel',
      'Lembur',
      'Rapat Khusus',
      'Perjalanan Dinas',
      'Jam Pengganti'
    )
  )
);

-- Perbaikan nama kolom bila skrip pernah tersimpan dengan salah ketik.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'absensi_kegiatan_khusus' and column_name = 'jam_sesesai'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'absensi_kegiatan_khusus' and column_name = 'jam_selesai'
  ) then
    alter table public.absensi_kegiatan_khusus rename column jam_sesesai to jam_selesai;
  end if;
end $$;

alter table public.absensi_kegiatan_khusus
  add column if not exists jam_selesai text;

alter table public.absensi_kegiatan_khusus
  add column if not exists total_menit integer;

alter table public.absensi_kegiatan_khusus
  add column if not exists jumlah_jp integer;

alter table public.absensi_kegiatan_khusus
  add column if not exists menit_per_jp integer;

alter table public.absensi_kegiatan_khusus
  add column if not exists jam_pelajaran integer[];

alter table public.absensi_kegiatan_khusus
  add column if not exists tanda_tangan text;

alter table public.absensi_kegiatan_khusus
  add column if not exists detail_jam_bimbel jsonb;

create index if not exists idx_absensi_kegiatan_unit_tanggal
  on public.absensi_kegiatan_khusus (unit, tanggal_kegiatan desc);

create index if not exists idx_absensi_kegiatan_user
  on public.absensi_kegiatan_khusus (user_id, tanggal_kegiatan desc);

alter table public.absensi_kegiatan_khusus enable row level security;

drop policy if exists "absensi kegiatan khusus baca" on public.absensi_kegiatan_khusus;
drop policy if exists "absensi kegiatan khusus tulis" on public.absensi_kegiatan_khusus;

create policy "absensi kegiatan khusus baca"
  on public.absensi_kegiatan_khusus
  for select
  to anon, authenticated
  using (true);

create policy "absensi kegiatan khusus tulis"
  on public.absensi_kegiatan_khusus
  for insert
  to anon, authenticated
  with check (true);

insert into storage.buckets (id, name, public)
values ('absensi-kegiatan-khusus', 'absensi-kegiatan-khusus', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "kegiatan khusus baca foto" on storage.objects;
drop policy if exists "kegiatan khusus unggah foto" on storage.objects;

create policy "kegiatan khusus baca foto"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'absensi-kegiatan-khusus');

create policy "kegiatan khusus unggah foto"
  on storage.objects
  for insert
  to anon, authenticated
  with check (bucket_id = 'absensi-kegiatan-khusus');
