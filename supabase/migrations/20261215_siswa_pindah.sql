-- Arsip siswa pindah sekolah (data historis; tidak dihapus dari siswa/tagihan).

create table if not exists public.siswa_pindah (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  nis text,
  nisn text,
  kelas text,
  jenis_kelamin text,
  tanggal_pindah date,
  sd_tujuan text,
  unit text,
  keterangan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_siswa_pindah_nis on public.siswa_pindah (nis);
create index if not exists idx_siswa_pindah_unit on public.siswa_pindah (unit);
create unique index if not exists idx_siswa_pindah_nis_unit on public.siswa_pindah (nis, unit)
  where nis is not null and nis <> '';

create or replace function public.set_siswa_pindah_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_siswa_pindah_updated on public.siswa_pindah;
create trigger trg_siswa_pindah_updated
  before update on public.siswa_pindah
  for each row execute function public.set_siswa_pindah_updated_at();

alter table public.siswa_pindah enable row level security;

drop policy if exists siswa_pindah_baca on public.siswa_pindah;
create policy siswa_pindah_baca on public.siswa_pindah for select using (true);

drop policy if exists siswa_pindah_tulis on public.siswa_pindah;
create policy siswa_pindah_tulis on public.siswa_pindah for all using (true) with check (true);

-- Contoh arsip: Muthohirotun Rindang Wardani (3C, NIS 231831)
insert into public.siswa_pindah (nama, nis, kelas, unit, sd_tujuan, keterangan, tanggal_pindah)
select
  'Muthohirotun Rindang Wardani',
  '231831',
  '3C',
  'Nogosari',
  null,
  'Siswa pindah — dikecualikan dari syarat pengambilan rapor ASAS aktif',
  current_date
where not exists (
  select 1 from public.siswa_pindah s where s.nis = '231831' and coalesce(s.unit, '') = 'Nogosari'
);

notify pgrst, 'reload schema';