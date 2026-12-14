-- ==========================================================================
-- ChassisLearnAr — Kontrak database game
-- Tahap 4: hasil lintasan, riwayat upgrade, RPC aman, dan RLS.
-- ==========================================================================

create table if not exists public.game_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  distance integer not null check (distance >= 0 and distance <= 1000000),
  fuel_remaining integer not null check (fuel_remaining >= 0 and fuel_remaining <= 100),
  finish_reason text not null check (finish_reason in ('fuel', 'flip', 'manual')),
  duration_seconds integer not null default 0
    check (duration_seconds >= 0 and duration_seconds <= 86400),
  coins_earned integer not null default 0 check (coins_earned >= 0),
  xp_earned integer not null default 0 check (xp_earned >= 0),
  is_new_best boolean not null default false,
  started_at timestamptz,
  finished_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  idempotency_key text
);

create unique index if not exists game_runs_user_idempotency_key_uq
  on public.game_runs (user_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.game_upgrade_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  component text not null check (component in ('suspensi', 'rem', 'kemudi', 'roda')),
  level_before integer not null check (level_before >= 0 and level_before <= 5),
  level_after integer not null check (level_after >= 0 and level_after <= 5),
  quiz_id uuid,
  question_id uuid,
  answer_correct boolean not null,
  created_at timestamptz not null default now(),
  constraint game_upgrade_level_change_ck
    check (
      (answer_correct and level_after = level_before + 1)
      or (not answer_correct and level_after = level_before)
    )
);

create index if not exists game_runs_user_finished_idx
  on public.game_runs (user_id, finished_at desc);

create index if not exists game_upgrade_history_user_created_idx
  on public.game_upgrade_history (user_id, created_at desc);

alter table public.game_runs enable row level security;
alter table public.game_upgrade_history enable row level security;

revoke insert, update, delete on public.game_runs from anon, authenticated;
revoke insert, update, delete on public.game_upgrade_history from anon, authenticated;
grant select on public.game_runs to authenticated;
grant select on public.game_upgrade_history to authenticated;

drop policy if exists "game_runs_read_own_or_guru" on public.game_runs;
create policy "game_runs_read_own_or_guru"
  on public.game_runs for select to authenticated
  using (user_id = auth.uid() or public.is_guru());

drop policy if exists "game_upgrade_read_own_or_guru" on public.game_upgrade_history;
create policy "game_upgrade_read_own_or_guru"
  on public.game_upgrade_history for select to authenticated
  using (user_id = auth.uid() or public.is_guru());

create or replace function public.submit_game_run(
  p_distance integer,
  p_fuel_remaining integer,
  p_finish_reason text,
  p_duration_seconds integer default 0,
  p_started_at timestamptz default null,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_existing public.game_runs%rowtype;
  v_coins integer;
  v_xp integer;
  v_is_new_best boolean;
  v_new_xp integer;
  v_run_id uuid;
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

  if p_distance is null or p_distance < 0 or p_distance > 1000000 then
    raise exception 'Jarak run tidak valid';
  end if;
  if p_fuel_remaining is null or p_fuel_remaining < 0 or p_fuel_remaining > 100 then
    raise exception 'Sisa bensin tidak valid';
  end if;
  if p_finish_reason not in ('fuel', 'flip', 'manual') then
    raise exception 'Alasan selesai tidak valid';
  end if;
  if p_duration_seconds is null or p_duration_seconds < 0 or p_duration_seconds > 86400 then
    raise exception 'Durasi run tidak valid';
  end if;

  if p_idempotency_key is not null then
    select * into v_existing
    from public.game_runs
    where idempotency_key = p_idempotency_key
      and user_id = v_user_id
    limit 1;

    if found then
      return jsonb_build_object(
        'run_id', v_existing.id,
        'distance', v_existing.distance,
        'coins_earned', v_existing.coins_earned,
        'xp_earned', v_existing.xp_earned,
        'is_new_best', v_existing.is_new_best,
        'duplicate', true
      );
    end if;
  end if;

  select coalesce(max(distance), 0) < p_distance
  into v_is_new_best
  from public.game_runs
  where user_id = v_user_id;

  v_coins := greatest(0, floor(p_distance / 100.0)::integer * 10);
  v_xp := greatest(0, floor(p_distance / 50.0)::integer * 5);
  if v_is_new_best then
    v_coins := v_coins + 50;
  end if;

  insert into public.game_runs (
    user_id, distance, fuel_remaining, finish_reason, duration_seconds,
    coins_earned, xp_earned, is_new_best, started_at, idempotency_key
  ) values (
    v_user_id, p_distance, p_fuel_remaining, p_finish_reason, p_duration_seconds,
    v_coins, v_xp, v_is_new_best, p_started_at, p_idempotency_key
  ) returning id into v_run_id;

  v_new_xp := v_profile.xp + v_xp;
  update public.profiles
  set koin = koin + v_coins,
      xp = v_new_xp,
      level = greatest(1, 1 + floor(v_new_xp / 500.0)::integer)
  where id = v_user_id;

  return jsonb_build_object(
    'run_id', v_run_id,
    'distance', p_distance,
    'coins_earned', v_coins,
    'xp_earned', v_xp,
    'is_new_best', v_is_new_best,
    'duplicate', false
  );
end;
$$;

revoke execute on function public.submit_game_run(integer, integer, text, integer, timestamptz, text)
  from public, anon;
grant execute on function public.submit_game_run(integer, integer, text, integer, timestamptz, text)
  to authenticated;

create or replace function public.submit_component_quiz(
  p_component text,
  p_quiz_id uuid,
  p_question_id uuid,
  p_answer text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_level integer;
  v_level_before integer;
  v_level_after integer;
  v_correct_answer text;
  v_answer_correct boolean;
  v_profile_xp integer;
  v_xp integer := 40;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_component not in ('suspensi', 'rem', 'kemudi', 'roda') then
    raise exception 'Komponen tidak valid';
  end if;

  select s.jawaban_benar
  into v_correct_answer
  from public.soal s
  join public.kuis k on k.id = s.kuis_id
  where s.id = p_question_id
    and s.kuis_id = p_quiz_id
    and k.published = true;

  if not found then
    raise exception 'Soal atau kuis tidak ditemukan';
  end if;

  v_answer_correct := btrim(p_answer) = btrim(v_correct_answer);

  select
    case p_component
      when 'suspensi' then upgrade_suspensi
      when 'rem' then upgrade_rem
      when 'kemudi' then upgrade_kemudi
      when 'roda' then upgrade_roda
    end
  into v_level
  from public.game_progress
  where user_id = v_user_id;

  v_level_before := coalesce(v_level, 0);

  if not v_answer_correct then
    insert into public.game_upgrade_history (
      user_id, component, level_before, level_after,
      quiz_id, question_id, answer_correct
    ) values (
      v_user_id, p_component, v_level_before, v_level_before,
      p_quiz_id, p_question_id, false
    );

    return jsonb_build_object(
      'component', p_component,
      'answer_correct', false,
      'level', v_level_before,
      'upgraded', false
    );
  end if;

  if v_level_before >= 5 then
    return jsonb_build_object(
      'component', p_component,
      'answer_correct', true,
      'level', 5,
      'upgraded', false,
      'reason', 'maksimal'
    );
  end if;

  v_level_after := v_level_before + 1;

  insert into public.game_progress (
    user_id,
    upgrade_suspensi,
    upgrade_rem,
    upgrade_kemudi,
    upgrade_roda
  ) values (
    v_user_id,
    case when p_component = 'suspensi' then v_level_after else 0 end,
    case when p_component = 'rem' then v_level_after else 0 end,
    case when p_component = 'kemudi' then v_level_after else 0 end,
    case when p_component = 'roda' then v_level_after else 0 end
  )
  on conflict (user_id) do update set
    upgrade_suspensi = case
      when p_component = 'suspensi' then public.game_progress.upgrade_suspensi + 1
      else public.game_progress.upgrade_suspensi
    end,
    upgrade_rem = case
      when p_component = 'rem' then public.game_progress.upgrade_rem + 1
      else public.game_progress.upgrade_rem
    end,
    upgrade_kemudi = case
      when p_component = 'kemudi' then public.game_progress.upgrade_kemudi + 1
      else public.game_progress.upgrade_kemudi
    end,
    upgrade_roda = case
      when p_component = 'roda' then public.game_progress.upgrade_roda + 1
      else public.game_progress.upgrade_roda
    end;

  insert into public.game_upgrade_history (
    user_id, component, level_before, level_after,
    quiz_id, question_id, answer_correct
  ) values (
    v_user_id, p_component, v_level_before, v_level_after,
    p_quiz_id, p_question_id, true
  );

  select xp into v_profile_xp
  from public.profiles
  where id = v_user_id;

  update public.profiles
  set xp = v_profile_xp + v_xp,
      level = greatest(1, 1 + floor((v_profile_xp + v_xp) / 500.0)::integer)
  where id = v_user_id;

  return jsonb_build_object(
    'component', p_component,
    'answer_correct', true,
    'level', v_level_after,
    'upgraded', true,
    'xp_earned', v_xp
  );
end;
$$;

revoke execute on function public.submit_component_quiz(text, uuid, uuid, text)
  from public, anon;
grant execute on function public.submit_component_quiz(text, uuid, uuid, text)
  to authenticated;

comment on table public.game_runs is
  'Hasil lintasan Chassis Garage. Insert dan update hanya melalui RPC submit_game_run.';
comment on table public.game_upgrade_history is
  'Riwayat kuis upgrade komponen. Level final disimpan di game_progress.';
