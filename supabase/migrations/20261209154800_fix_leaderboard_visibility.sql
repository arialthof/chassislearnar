-- ==========================================================================
-- Leaderboard: izinkan semua siswa membaca peringkat angkatan XI
-- --------------------------------------------------------------------------
-- Tabel public.profiles dilindungi RLS "profiles_read_own_or_guru", sehingga
-- siswa hanya bisa membaca profilnya sendiri. View leaderboard sebelumnya
-- berjalan dengan security_invoker = on, akibatnya setiap siswa hanya melihat
-- satu baris (dirinya sendiri) di leaderboard.
--
-- View ini sengaja dijalankan sebagai pemilik (security definer) agar bisa
-- membaca profil siswa lain, tetapi HANYA mengekspos kolom publik:
-- id, nama_lengkap, koin, xp, level, dan nama kelas. Email dan data pribadi
-- lain tidak pernah ikut terekspos. Ini adalah perilaku yang diinginkan untuk
-- papan peringkat.
-- ==========================================================================

create or replace view public.leaderboard
with (security_invoker = false)
as
select
  p.id,
  p.nama_lengkap,
  p.koin,
  p.xp,
  p.level,
  k.nama as kelas
from public.profiles p
left join public.kelas k on k.id = p.kelas_id
where p.role = 'siswa'
  and p.status = 'aktif'
order by p.koin desc, p.xp desc;

grant select on public.leaderboard to authenticated;

comment on view public.leaderboard is
  'Peringkat publik siswa aktif. Sengaja security definer; hanya kolom publik tanpa email.';
