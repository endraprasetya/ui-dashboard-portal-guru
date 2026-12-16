-- Form pengajuan rekomendasi pengambilan rapor (Portal Wali).
-- Aman dijalankan ulang. Tambahan kolom tetap tersimpan meskipun penyesuaian status gagal.
-- Tabel: public.tabel_pengajuan_keringanan

alter table public.tabel_pengajuan_keringanan add column if not exists nama_wali_murid text;
alter table public.tabel_pengajuan_keringanan add column if not exists no_wa_aktif text;
alter table public.tabel_pengajuan_keringanan add column if not exists alasan_belum_lunas text;
alter table public.tabel_pengajuan_keringanan add column if not exists nominal_cicilan_pasca_asas text;
alter table public.tabel_pengajuan_keringanan add column if not exists nominal_cicilan_angka numeric;
alter table public.tabel_pengajuan_keringanan add column if not exists rencana_penyelesaian text;
alter table public.tabel_pengajuan_keringanan add column if not exists catatan_kepsek text;
alter table public.tabel_pengajuan_keringanan add column if not exists catatan_keputusan text;

do $$
begin
  update public.tabel_pengajuan_keringanan
  set status_persetujuan = case lower(trim(status_persetujuan))
    when 'pending' then 'menunggu_persetujuan'
    when 'disetujui' then 'disetujui'
    when 'diterima' then 'disetujui'
    when 'telah disetujui' then 'disetujui'
    when 'ditolak' then 'ditolak'
    else status_persetujuan
  end;

  alter table public.tabel_pengajuan_keringanan drop constraint if exists tabel_pengajuan_keringanan_status_chk;
  alter table public.tabel_pengajuan_keringanan
    alter column status_persetujuan set default 'menunggu_persetujuan';
  alter table public.tabel_pengajuan_keringanan
    add constraint tabel_pengajuan_keringanan_status_chk
    check (status_persetujuan in ('menunggu_persetujuan', 'disetujui', 'ditolak', 'Pending', 'Disetujui', 'Ditolak'));
exception
  when others then
    raise notice 'Kolom form wali sudah ditambahkan. Penyesuaian status dilewati: %', sqlerrm;
end $$;

notify pgrst, 'reload schema';
