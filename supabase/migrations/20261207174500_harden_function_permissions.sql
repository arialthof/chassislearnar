-- ============================================================================
-- ChassisLearnAr — harden function permissions
-- ----------------------------------------------------------------------------
-- 1. Kunci search_path fungsi trigger agar tidak bisa dibajak lewat schema lain.
-- 2. Cabut akses RPC langsung ke fungsi internal (trigger & helper RLS).
--    Trigger tetap berjalan karena EXECUTE dicek saat CREATE TRIGGER, bukan
--    saat trigger menyala.
-- ============================================================================

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Hanya auth service yang perlu menjalankan trigger pembuat profil.
revoke execute on function public.handle_new_user()
  from public, anon, authenticated;
grant execute on function public.handle_new_user()
  to supabase_auth_admin;

-- Fungsi trigger tidak perlu diekspos sebagai RPC.
revoke execute on function public.protect_profile_fields()
  from public, anon, authenticated;
revoke execute on function public.touch_updated_at()
  from public, anon, authenticated;

-- is_guru() dipakai di dalam policy RLS, jadi authenticated tetap boleh
-- menjalankannya; anon tidak perlu.
revoke execute on function public.is_guru()
  from public, anon;
grant execute on function public.is_guru()
  to authenticated;
