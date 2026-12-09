-- Absensi kegiatan khusus: Jam Pengganti + rincian Les Bimbel untuk hitungan honor.
-- Jalankan di Supabase SQL Editor. Tidak mengubah data siswa atau filter unit.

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

comment on column public.absensi_kegiatan_khusus.total_menit is
  'Total menit mengajar untuk rekap honor. Les Bimbel = jumlah JP terpilih x menit per JP.';

comment on column public.absensi_kegiatan_khusus.jumlah_jp is
  'Jumlah JP Les Bimbel yang dipilih guru login.';

comment on column public.absensi_kegiatan_khusus.menit_per_jp is
  'Menit tiap jam pelajaran Les Bimbel.';

comment on column public.absensi_kegiatan_khusus.tanda_tangan is
  'Data URL tanda tangan guru pada Les Bimbel.';

comment on column public.absensi_kegiatan_khusus.detail_jam_bimbel is
  'Rincian Les Bimbel: user_id, nama_guru, tanggal, jam_pelajaran, jumlah_jp, menit_per_jp, total_menit, tanda_tangan.';

update public.absensi_kegiatan_khusus
set kategori = 'Jam Pengganti'
where kategori = 'Jam Tambahan';

alter table public.absensi_kegiatan_khusus
  drop constraint if exists absensi_kegiatan_khusus_kategori_chk;

alter table public.absensi_kegiatan_khusus
  add constraint absensi_kegiatan_khusus_kategori_chk
  check (
    kategori in (
      'Kepanduan',
      'Ekstrakurikuler',
      'Les Bimbel',
      'Lembur',
      'Rapat Khusus',
      'Perjalanan Dinas',
      'Jam Pengganti'
    )
  );

notify pgrst, 'reload schema';
