-- Master TP (Tujuan Pembelajaran) Rapor Kurikulum Merdeka
-- mapel_id = kode mapel internal (mis. pkn, bind) selaras dengan rapor_kurmer_nilai / filter mapel.

create table if not exists public.master_tp (
  id uuid primary key default gen_random_uuid(),
  tahun_ajaran text not null,
  semester text not null,
  kelas text not null,
  mapel_id text not null,
  urutan_tp integer not null check (urutan_tp between 1 and 10),
  kode_tp text not null,
  deskripsi_tp varchar(150) not null default '',
  unit text,
  diperbarui_oleh text,
  updated_at timestamptz not null default now(),
  constraint master_tp_unik unique (tahun_ajaran, semester, kelas, mapel_id, urutan_tp)
);

create index if not exists idx_master_tp_konteks on public.master_tp (tahun_ajaran, semester, kelas, mapel_id);

alter table public.master_tp enable row level security;

drop policy if exists "anon all master_tp" on public.master_tp;
create policy "anon all master_tp" on public.master_tp
  for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.master_tp to anon, authenticated;

notify pgrst, 'reload schema';