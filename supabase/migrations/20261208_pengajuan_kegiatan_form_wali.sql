-- Form pengajuan mengikuti kegiatan (Portal Wali) + status persetujuan baru.
-- Tabel: public.tabel_pengajuan_keringanan

alter table public.tabel_pengajuan_keringanan add column if not exists nama_wali_murid text;
alter table public.tabel_pengajuan_keringanan add column if not exists no_wa_aktif text;
alter table public.tabel_pengajuan_keringanan add column if not exists alasan_belum_lunas text;
alter table public.tabel_pengajuan_keringanan add column if not exists nominal_cicilan_pasca_asas text;
alter table public.tabel_pengajuan_keringanan add column if not exists nominal_cicilan_angka numeric;
alter table public.tabel_pengajuan_keringanan add column if not exists rencana_penyelesaian text;

alter table public.tabel_pengajuan_keringanan drop constraint if exists tabel_pengajuan_keringanan_status_chk;

update public.tabel_pengajuan_keringanan
set status_persetujuan = case lower(trim(status_persetujuan))
  when 'pending' then 'menunggu_persetujuan'
  when 'disetujui' then 'disetujui'
  when 'ditolak' then 'ditolak'
  else status_persetujuan
end;

alter table public.tabel_pengajuan_keringanan
  alter column status_persetujuan set default 'menunggu_persetujuan';

alter table public.tabel_pengajuan_keringanan
  add constraint tabel_pengajuan_keringanan_status_chk
  check (status_persetujuan in ('menunggu_persetujuan', 'disetujui', 'ditolak', 'Pending', 'Disetujui', 'Ditolak'));

notify pgrst, 'reload schema';