-- Perbarui NIY Kepala Sekolah Sri Sunarko Utomo, S.Pd (aman dijalankan ulang).

update public.setting
set niy = '19780520201307208'
where regexp_replace(lower(coalesce(nilai, '')), '[^a-z]', '', 'g') like '%srisunarkoutomo%'
   or regexp_replace(coalesce(niy, ''), '\s+', '', 'g') in (
     '1978052020130208',
     '19780520201307208'
   )
   or coalesce(niy, '') ~* '197805202013\s*0?208';

notify pgrst, 'reload schema';