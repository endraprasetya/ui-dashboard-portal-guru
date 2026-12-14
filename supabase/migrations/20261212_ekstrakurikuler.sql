-- Ekstrakurikuler kelas 4–6 · identitas peserta = NIS

create table if not exists public.ekstra_kegiatan (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  gender text not null check (gender in ('putra', 'putri', 'keduanya')),
  wajib boolean not null default false,
  urutan integer not null default 0,
  aktif boolean not null default true
);

insert into public.ekstra_kegiatan (kode, nama, gender, wajib, urutan) values
  ('kepanduan', 'Kepanduan', 'keduanya', true, 0),
  ('sepakbola', 'Sepakbola', 'putra', false, 1),
  ('taekwondo', 'Taekwondo', 'putra', false, 2),
  ('tahsin', 'Tahsin', 'putra', false, 3),
  ('desain_grafis', 'Desain grafis', 'keduanya', false, 4),
  ('tata_boga', 'Tata boga', 'putri', false, 5),
  ('hasta_karya', 'Hasta karya', 'putri', false, 6)
on conflict (kode) do update set
  nama = excluded.nama,
  gender = excluded.gender,
  wajib = excluded.wajib,
  urutan = excluded.urutan,
  aktif = true;

create table if not exists public.ekstra_peserta (
  id uuid primary key default gen_random_uuid(),
  ekstra_id uuid not null references public.ekstra_kegiatan (id) on delete cascade,
  nis text not null,
  kelas text not null,
  unit text,
  wajib boolean not null default false,
  tahun_ajaran text,
  created_at timestamptz not null default now(),
  constraint ekstra_peserta_unik unique (ekstra_id, nis)
);

create index if not exists idx_ekstra_peserta_nis on public.ekstra_peserta (nis);
create index if not exists idx_ekstra_peserta_kelas on public.ekstra_peserta (kelas, unit);

create table if not exists public.ekstra_materi (
  id uuid primary key default gen_random_uuid(),
  ekstra_id uuid not null references public.ekstra_kegiatan (id) on delete cascade,
  unit text,
  tanggal date not null,
  topik text not null,
  ringkasan text not null default '',
  pembuat text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ekstra_materi_konteks on public.ekstra_materi (ekstra_id, tanggal desc);

create table if not exists public.ekstra_absensi (
  id uuid primary key default gen_random_uuid(),
  ekstra_id uuid not null references public.ekstra_kegiatan (id) on delete cascade,
  tanggal date not null,
  nis text not null,
  status text not null check (status in ('hadir', 'izin', 'sakit', 'alfa')),
  unit text,
  catatan text not null default '',
  created_at timestamptz not null default now(),
  constraint ekstra_absensi_unik unique (ekstra_id, tanggal, nis)
);

create index if not exists idx_ekstra_absensi_tanggal on public.ekstra_absensi (ekstra_id, tanggal);

create table if not exists public.ekstra_penilaian (
  id uuid primary key default gen_random_uuid(),
  ekstra_id uuid not null references public.ekstra_kegiatan (id) on delete cascade,
  nis text not null,
  nilai_praktek numeric(5, 2),
  predikat text,
  keterangan text not null default '',
  unit text,
  updated_at timestamptz not null default now(),
  constraint ekstra_penilaian_unik unique (ekstra_id, nis)
);

alter table public.ekstra_kegiatan enable row level security;
alter table public.ekstra_peserta enable row level security;
alter table public.ekstra_materi enable row level security;
alter table public.ekstra_absensi enable row level security;
alter table public.ekstra_penilaian enable row level security;

drop policy if exists "anon all ekstra_kegiatan" on public.ekstra_kegiatan;
create policy "anon all ekstra_kegiatan" on public.ekstra_kegiatan for all to anon, authenticated using (true) with check (true);

drop policy if exists "anon all ekstra_peserta" on public.ekstra_peserta;
create policy "anon all ekstra_peserta" on public.ekstra_peserta for all to anon, authenticated using (true) with check (true);

drop policy if exists "anon all ekstra_materi" on public.ekstra_materi;
create policy "anon all ekstra_materi" on public.ekstra_materi for all to anon, authenticated using (true) with check (true);

drop policy if exists "anon all ekstra_absensi" on public.ekstra_absensi;
create policy "anon all ekstra_absensi" on public.ekstra_absensi for all to anon, authenticated using (true) with check (true);

drop policy if exists "anon all ekstra_penilaian" on public.ekstra_penilaian;
create policy "anon all ekstra_penilaian" on public.ekstra_penilaian for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.ekstra_kegiatan to anon, authenticated;
grant select, insert, update, delete on public.ekstra_peserta to anon, authenticated;
grant select, insert, update, delete on public.ekstra_materi to anon, authenticated;
grant select, insert, update, delete on public.ekstra_absensi to anon, authenticated;
grant select, insert, update, delete on public.ekstra_penilaian to anon, authenticated;

notify pgrst, 'reload schema';