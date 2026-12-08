-- ============================================================================
-- ChassisLearnAr — Supabase schema (initial migration)
-- ----------------------------------------------------------------------------
-- Dijalankan dengan Supabase CLI:
--   supabase link --project-ref <project-ref>
--   supabase db push
--
-- Atau, jika tidak memakai CLI, buka Supabase Dashboard > SQL Editor dan
-- tempel seluruh isi file ini. Pilih salah satu, jangan keduanya.
-- Aman dijalankan ulang (idempotent) untuk sebagian besar objek.
--
-- Setelah schema diterapkan:
-- 1. Authentication > Providers > Email: aktifkan "Confirm email".
-- 2. Authentication > URL Configuration:
--    - Site URL: http://localhost:5500 (atau URL GitHub Pages Anda)
--    - Redirect URLs: http://localhost:5500/** dan
--      https://<username>.github.io/chassislearnar/**
-- 3. Buat akun guru lewat Authentication > Users, lalu jalankan:
--    update public.profiles set role = 'guru' where email = 'guru@sekolah.sch.id';
-- ============================================================================

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. TABEL
-- ============================================================================

-- Kelas -----------------------------------------------------------------------
create table if not exists public.kelas (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique,
  tingkat text,
  created_at timestamptz not null default now()
);

-- Profil ----------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama_lengkap text not null,
  email text not null,
  role text not null default 'siswa' check (role in ('siswa', 'guru')),
  kelas_id uuid references public.kelas (id) on delete set null,
  avatar_url text,
  status text not null default 'aktif' check (status in ('aktif', 'nonaktif')),
  koin integer not null default 0,
  xp integer not null default 0,
  level integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Materi ----------------------------------------------------------------------
create table if not exists public.materi (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  slug text unique,
  deskripsi text,
  konten text,
  gambar_url text,
  video_url text,
  kategori text,
  urutan integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kuis ------------------------------------------------------------------------
create table if not exists public.kuis (
  id uuid primary key default gen_random_uuid(),
  materi_id uuid references public.materi (id) on delete cascade,
  judul text not null,
  deskripsi text,
  durasi_menit integer not null default 10,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Soal ------------------------------------------------------------------------
-- Kolom jawaban_benar TIDAK boleh dibaca siswa. Gunakan view soal_siswa / RPC.
create table if not exists public.soal (
  id uuid primary key default gen_random_uuid(),
  kuis_id uuid not null references public.kuis (id) on delete cascade,
  pertanyaan text not null,
  gambar_url text,
  opsi jsonb not null default '[]'::jsonb,
  jawaban_benar text not null,
  pembahasan text,
  poin integer not null default 10,
  urutan integer not null default 0
);

-- Hasil kuis ------------------------------------------------------------------
create table if not exists public.hasil_kuis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kuis_id uuid not null references public.kuis (id) on delete cascade,
  skor integer not null default 0,
  total_poin integer not null default 0,
  jawaban jsonb,
  waktu_mulai timestamptz,
  waktu_selesai timestamptz not null default now()
);

-- Progres materi --------------------------------------------------------------
create table if not exists public.progress_materi (
  user_id uuid not null references public.profiles (id) on delete cascade,
  materi_id uuid not null references public.materi (id) on delete cascade,
  selesai boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, materi_id)
);

-- Progres game ----------------------------------------------------------------
create table if not exists public.game_progress (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  upgrade_rem integer not null default 0,
  upgrade_suspensi integer not null default 0,
  upgrade_kemudi integer not null default 0,
  upgrade_roda integer not null default 0,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. FUNGSI & TRIGGER
-- ============================================================================

-- Cek apakah user yang sedang login adalah guru aktif.
create or replace function public.is_guru()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'guru'
      and status = 'aktif'
  );
$$;

-- Buat profil otomatis saat user baru mendaftar.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_kelas_id uuid;
  v_kelas_nama text;
begin
  v_kelas_nama := nullif(new.raw_user_meta_data ->> 'kelas_nama', '');

  begin
    v_kelas_id := nullif(new.raw_user_meta_data ->> 'kelas_id', '')::uuid;
  exception
    when others then
      v_kelas_id := null;
  end;

  if v_kelas_id is null and v_kelas_nama is not null then
    select id into v_kelas_id
    from public.kelas
    where nama = v_kelas_nama
    limit 1;
  end if;

  insert into public.profiles (
    id,
    nama_lengkap,
    email,
    role,
    kelas_id,
    status
  )
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'nama_lengkap', ''),
      split_part(new.email, '@', 1)
    ),
    new.email,
    'siswa',
    v_kelas_id,
    'aktif'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Cegah siswa mengubah field sensitif pada profilnya sendiri.
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() bernilai null saat query dijalankan dari SQL Editor atau
  -- memakai service_role, sehingga admin tetap bisa mengubah role/koin.
  if auth.uid() is not null and not public.is_guru() then
    if new.id is distinct from old.id
      or new.email is distinct from old.email
      or new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.koin is distinct from old.koin
      or new.xp is distinct from old.xp
      or new.level is distinct from old.level
      or new.kelas_id is distinct from old.kelas_id
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Tidak diizinkan mengubah field tersebut';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields
before update on public.profiles
for each row execute function public.protect_profile_fields();

-- Updated_at otomatis.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists touch_materi_updated_at on public.materi;
create trigger touch_materi_updated_at
before update on public.materi
for each row execute function public.touch_updated_at();

drop trigger if exists touch_kuis_updated_at on public.kuis;
create trigger touch_kuis_updated_at
before update on public.kuis
for each row execute function public.touch_updated_at();

drop trigger if exists touch_game_progress_updated_at on public.game_progress;
create trigger touch_game_progress_updated_at
before update on public.game_progress
for each row execute function public.touch_updated_at();

-- ============================================================================
-- 3. ROW LEVEL SECURITY
-- ============================================================================

alter table public.kelas enable row level security;
alter table public.profiles enable row level security;
alter table public.materi enable row level security;
alter table public.kuis enable row level security;
alter table public.soal enable row level security;
alter table public.hasil_kuis enable row level security;
alter table public.progress_materi enable row level security;
alter table public.game_progress enable row level security;

-- Kelas -----------------------------------------------------------------------
-- Daftar kelas perlu bisa dibaca saat halaman pendaftaran (belum login) agar
-- dropdown kelas menampilkan UUID yang benar. Isinya bukan data sensitif.
drop policy if exists "kelas_read_authenticated" on public.kelas;
drop policy if exists "kelas_read_public" on public.kelas;
create policy "kelas_read_public"
on public.kelas for select
to anon, authenticated
using (true);

grant select on public.kelas to anon, authenticated;

drop policy if exists "kelas_write_guru" on public.kelas;
create policy "kelas_write_guru"
on public.kelas for all
to authenticated
using (public.is_guru())
with check (public.is_guru());

-- Profil ----------------------------------------------------------------------
drop policy if exists "profiles_read_own_or_guru" on public.profiles;
create policy "profiles_read_own_or_guru"
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_guru());

drop policy if exists "profiles_update_own_or_guru" on public.profiles;
create policy "profiles_update_own_or_guru"
on public.profiles for update
to authenticated
using (id = auth.uid() or public.is_guru())
with check (id = auth.uid() or public.is_guru());

-- Materi ----------------------------------------------------------------------
drop policy if exists "materi_read_published" on public.materi;
create policy "materi_read_published"
on public.materi for select
to authenticated
using (published = true or public.is_guru());

drop policy if exists "materi_write_guru" on public.materi;
create policy "materi_write_guru"
on public.materi for all
to authenticated
using (public.is_guru())
with check (public.is_guru());

-- Kuis ------------------------------------------------------------------------
drop policy if exists "kuis_read_published" on public.kuis;
create policy "kuis_read_published"
on public.kuis for select
to authenticated
using (published = true or public.is_guru());

drop policy if exists "kuis_write_guru" on public.kuis;
create policy "kuis_write_guru"
on public.kuis for all
to authenticated
using (public.is_guru())
with check (public.is_guru());

-- Soal (raw, berisi kunci jawaban) --------------------------------------------
drop policy if exists "soal_read_guru" on public.soal;
create policy "soal_read_guru"
on public.soal for select
to authenticated
using (public.is_guru());

drop policy if exists "soal_write_guru" on public.soal;
create policy "soal_write_guru"
on public.soal for all
to authenticated
using (public.is_guru())
with check (public.is_guru());

-- Hasil kuis ------------------------------------------------------------------
drop policy if exists "hasil_read_own_or_guru" on public.hasil_kuis;
create policy "hasil_read_own_or_guru"
on public.hasil_kuis for select
to authenticated
using (user_id = auth.uid() or public.is_guru());

-- Insert hasil kuis sebaiknya lewat RPC penilaian (submit_kuis) agar skor
-- tidak bisa dipalsukan dari browser. Policy insert sengaja tidak dibuat.

-- Progres materi --------------------------------------------------------------
drop policy if exists "progress_read_own_or_guru" on public.progress_materi;
create policy "progress_read_own_or_guru"
on public.progress_materi for select
to authenticated
using (user_id = auth.uid() or public.is_guru());

drop policy if exists "progress_insert_own" on public.progress_materi;
create policy "progress_insert_own"
on public.progress_materi for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "progress_update_own" on public.progress_materi;
create policy "progress_update_own"
on public.progress_materi for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Progres game ----------------------------------------------------------------
drop policy if exists "game_read_own_or_guru" on public.game_progress;
create policy "game_read_own_or_guru"
on public.game_progress for select
to authenticated
using (user_id = auth.uid() or public.is_guru());

drop policy if exists "game_upsert_own" on public.game_progress;
create policy "game_upsert_own"
on public.game_progress for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "game_update_own" on public.game_progress;
create policy "game_update_own"
on public.game_progress for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ============================================================================
-- 4. VIEW AMAN UNTUK SISWA
-- ============================================================================

-- Leaderboard: hanya kolom publik, tanpa email.
create or replace view public.leaderboard as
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

-- Soal tanpa kunci jawaban, hanya untuk kuis yang sudah published.
create or replace view public.soal_siswa as
select
  s.id,
  s.kuis_id,
  s.pertanyaan,
  s.gambar_url,
  s.opsi,
  s.poin,
  s.urutan
from public.soal s
join public.kuis k on k.id = s.kuis_id
where k.published = true;

grant select on public.soal_siswa to authenticated;

-- ============================================================================
-- 5. SEED KELAS
-- ============================================================================

insert into public.kelas (nama, tingkat)
values
  ('X TKRO 1', 'X'),
  ('XI TKRO 1', 'XI'),
  ('XII TKRO 1', 'XII')
on conflict (nama) do nothing;

-- ============================================================================
-- 6. CONTOH MEMBUAT AKUN GURU
-- ----------------------------------------------------------------------------
-- 1) Buka Authentication > Users > Add user.
--    Isi email dan password guru, centang "Auto Confirm User".
-- 2) Jalankan SQL berikut (ganti emailnya):
--
--    update public.profiles
--    set role = 'guru', status = 'aktif'
--    where email = 'guru@sekolah.sch.id';
-- ============================================================================
