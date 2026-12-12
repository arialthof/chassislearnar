-- ==========================================================================
-- Nama panggilan siswa
-- --------------------------------------------------------------------------
-- Nama panggilan hanya dipakai untuk sapaan di hero dashboard. Nama lengkap
-- tetap menjadi sumber data utama untuk sidebar, topbar, dan leaderboard.
--
-- Kolom boleh kosong. Jika kosong, frontend memakai nama depan dari
-- nama_lengkap. Nilai yang diisi dibatasi 2-30 karakter agar tampilan hero
-- tetap rapi dan tidak bisa diisi teks kosong/spasi saja.
-- ==========================================================================

alter table public.profiles
  add column if not exists nama_panggilan text;

alter table public.profiles
  drop constraint if exists profiles_nama_panggilan_length;

alter table public.profiles
  add constraint profiles_nama_panggilan_length
  check (
    nama_panggilan is null
    or char_length(btrim(nama_panggilan)) between 2 and 30
  );

comment on column public.profiles.nama_panggilan is
  'Nama panggilan untuk sapaan hero dashboard. Null berarti memakai nama depan.';
