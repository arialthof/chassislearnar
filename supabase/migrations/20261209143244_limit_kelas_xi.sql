-- ============================================================================
-- BATASI KELAS KE ANGKATAN XI
-- ============================================================================
-- Target penggunaan saat ini hanya angkatan XI dengan dua kelas paralel:
-- XI TKR 1 dan XI TKR 2. Database remote sudah berada pada kondisi ini;
-- migration ini memastikan setup baru dari nol juga berakhir sama.
--
-- Profiles yang masih merujuk kelas lain akan kehilangan kelas
-- (kelas_id menjadi null) karena relasi memakai on delete set null.

delete from public.kelas
where nama not in ('XI TKR 1', 'XI TKR 2');
