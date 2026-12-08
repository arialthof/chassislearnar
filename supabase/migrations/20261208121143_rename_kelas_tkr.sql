-- ============================================================================
-- RENAME KELAS: TKRO -> TKR
-- ============================================================================
-- Nama kelas di sekolah memakai "TKR" (Teknik Kendaraan Ringan), sedangkan
-- nama jurusan tetap "TKRO" (Teknik Kendaraan Ringan Otomotif).
--
-- Database remote sudah diubah manual menjadi TKR. Migration ini memastikan
-- instalasi baru (yang masih mendapat seed TKRO dari migration sebelumnya)
-- juga berakhir dengan nama TKR. Guard `not exists` mencegah benturan unique
-- jika kedua varian nama sudah ada.

update public.kelas as k
set nama = v.nama_baru
from (
  values
    ('X TKRO 1',   'X TKR 1'),
    ('X TKRO 2',   'X TKR 2'),
    ('XI TKRO 1',  'XI TKR 1'),
    ('XI TKRO 2',  'XI TKR 2'),
    ('XII TKRO 1', 'XII TKR 1'),
    ('XII TKRO 2', 'XII TKR 2')
) as v(nama_lama, nama_baru)
where k.nama = v.nama_lama
  and not exists (
    select 1
    from public.kelas as existing
    where existing.nama = v.nama_baru
  );
