-- Kolom unit lintas 3 unit (tanpa mengubah NIS / kunci siswa).

alter table public.jurnal_pembelajaran add column if not exists unit text;
create index if not exists idx_jurnal_pembelajaran_unit on public.jurnal_pembelajaran (unit);
create index if not exists idx_jurnal_pembelajaran_unit_tanggal on public.jurnal_pembelajaran (unit, tanggal desc);

alter table public.setoran_tahfidz add column if not exists unit text;
create index if not exists idx_setoran_tahfidz_unit on public.setoran_tahfidz (unit);
create index if not exists idx_setoran_tahfidz_unit_siswa on public.setoran_tahfidz (unit, id_siswa);

alter table public.setoran_qiroah add column if not exists unit text;
create index if not exists idx_setoran_qiroah_unit on public.setoran_qiroah (unit);
create index if not exists idx_setoran_qiroah_unit_siswa on public.setoran_qiroah (unit, id_siswa);

-- Absensi / kegiatan khusus (jika tabel ada di proyek yang sama)
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'absensi_kegiatan_khusus'
  ) then
    execute 'alter table public.absensi_kegiatan_khusus add column if not exists unit text';
    execute 'create index if not exists idx_absensi_kegiatan_unit on public.absensi_kegiatan_khusus (unit)';
  end if;
end $$;

comment on column public.jurnal_pembelajaran.unit is 'Unit sekolah (Nogosari/Kartasura/Cepogo) — filter isolasi.';
comment on column public.setoran_tahfidz.unit is 'Unit siswa saat setoran dicatat.';
comment on column public.setoran_qiroah.unit is 'Unit siswa saat setoran dicatat.';

notify pgrst, 'reload schema';