-- ==========================================================================
-- ChassisLearnAr — Achievement unlock RPC (Tahap 8)
-- ==========================================================================

create or replace function public.refresh_game_achievements()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_progress public.game_progress%rowtype;
  v_run_count integer := 0;
  v_best_distance integer := 0;
  v_total_distance bigint := 0;
  v_added_coins integer := 0;
  v_added_xp integer := 0;
  v_record record;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
    and role = 'siswa'
    and status = 'aktif';

  if not found then
    raise exception 'Siswa aktif tidak ditemukan';
  end if;

  select
    coalesce(count(*), 0),
    coalesce(max(distance), 0),
    coalesce(sum(distance), 0)
  into v_run_count, v_best_distance, v_total_distance
  from public.game_runs
  where user_id = v_user_id;

  select * into v_progress
  from public.game_progress
  where user_id = v_user_id;

  for v_record in
    select a.*
    from public.game_achievements a
    where
      (a.target_runs is not null and v_run_count >= a.target_runs)
      or (a.target_distance is not null and v_best_distance >= a.target_distance)
      or (a.target_total_distance is not null and v_total_distance >= a.target_total_distance)
      or (
        a.code = 'suspensi_master'
        and coalesce(v_progress.upgrade_suspensi, 0) >= a.target_component_levels
      )
      or (
        a.code = 'rem_master'
        and coalesce(v_progress.upgrade_rem, 0) >= a.target_component_levels
      )
      or (
        a.code = 'kemudi_master'
        and coalesce(v_progress.upgrade_kemudi, 0) >= a.target_component_levels
      )
      or (
        a.code = 'roda_master'
        and coalesce(v_progress.upgrade_roda, 0) >= a.target_component_levels
      )
  loop
    insert into public.game_student_achievements (
      user_id, achievement_code
    ) values (
      v_user_id, v_record.code
    ) on conflict (user_id, achievement_code) do nothing;

    if found then
      v_added_coins := v_added_coins + v_record.reward_coins;
      v_added_xp := v_added_xp + v_record.reward_xp;
    end if;
  end loop;

  if v_added_coins > 0 or v_added_xp > 0 then
    update public.profiles
    set koin = koin + v_added_coins,
        xp = xp + v_added_xp,
        level = greatest(1, 1 + floor((xp + v_added_xp) / 500.0)::integer)
    where id = v_user_id;
  end if;

  return jsonb_build_object(
    'unlocked_coins', v_added_coins,
    'unlocked_xp', v_added_xp,
    'run_count', v_run_count,
    'best_distance', v_best_distance,
    'total_distance', v_total_distance
  );
end;
$$;

revoke execute on function public.refresh_game_achievements()
  from public, anon;
grant execute on function public.refresh_game_achievements()
  to authenticated;

create or replace view public.game_leaderboard
with (security_invoker = false)
as
select
  p.id,
  p.nama_lengkap,
  k.nama as kelas,
  coalesce(max(r.distance), 0) as best_distance,
  coalesce(sum(r.distance), 0) as total_distance,
  coalesce(count(r.id), 0) as run_count
from public.profiles p
left join public.kelas k on k.id = p.kelas_id
left join public.game_runs r on r.user_id = p.id
where p.role = 'siswa'
  and p.status = 'aktif'
group by p.id, p.nama_lengkap, k.nama
order by best_distance desc, total_distance desc, p.nama_lengkap asc;

grant select on public.game_leaderboard to authenticated;
