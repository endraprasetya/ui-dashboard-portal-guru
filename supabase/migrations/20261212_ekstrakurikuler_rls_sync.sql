-- Sinkron grant + RLS untuk tabel ekstra_* (aman dijalankan ulang di Supabase SQL Editor).

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on public.ekstra_kegiatan to anon, authenticated;
grant select, insert, update, delete on public.ekstra_peserta to anon, authenticated;
grant select, insert, update, delete on public.ekstra_materi to anon, authenticated;
grant select, insert, update, delete on public.ekstra_absensi to anon, authenticated;
grant select, insert, update, delete on public.ekstra_penilaian to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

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

notify pgrst, 'reload schema';