-- ============================================================================
-- BERSIHKAN KELAS LAMA BERKODE "TKR"
-- ============================================================================
-- Database remote sempat berisi seed lama dengan nama "TKR" (tanpa O).
-- Kelas pengganti "TKRO" sudah ditambahkan oleh migration
-- 20261208114738_expand_kelas.sql. Hapus sisa seed lama agar setiap angkatan
-- hanya memiliki dua kelas. Pada database baru, migration ini tidak
-- menghapus apa pun karena baris TKR tidak pernah dibuat.

delete from public.kelas
where nama in ('X TKR 1', 'XI TKR 1', 'XII TKR 1');
