-- ============================================================================
-- ChassisLearnAr — CR-005: tantangan bensin dan koin acak per run
-- - Seed koin dibuat dan disimpan server saat biaya masuk dibayar.
-- - Frontend dan RPC memakai Park-Miller PRNG yang sama untuk pickup tiap 50 m.
-- - Reward lintasan dihitung ulang server dari seed, jarak, dan indeks pickup.
-- ============================================================================

-- Seed tetap per run menjaga nilai pickup konsisten di HUD dan submit ulang,
-- tanpa menyimpan satu baris untuk setiap pickup koin.
alter table public.game_entry_fees
  add column if not exists coin_seed integer;

update public.game_entry_fees
set coin_seed = floor(random() * 2147483646)::integer + 1
where coin_seed is null;

alter table public.game_entry_fees
  alter column coin_seed set not null;

-- Fungsi internal: jumlah reward pickup 1..N dari seed yang disimpan server.
create or replace function public.game_coin_reward_total(
  p_seed integer,
  p_pickups integer
)
returns integer
language plpgsql
immutable
set search_path = public
as $$
declare
  v_state integer;
  v_total integer := 0;
  v_index integer;
begin
  if p_seed is null or p_seed < 1 or p_seed > 2147483646 then
    raise exception 'Seed koin tidak valid';
  end if;
  if p_pickups is null or p_pickups < 0 or p_pickups > 20000 then
    raise exception 'Jumlah pickup koin tidak valid';
  end if;
  if p_pickups = 0 then
    return 0;
  end if;

  v_state := p_seed;
  for v_index in 1..p_pickups loop
    v_state := mod(v_state::bigint * 48271, 2147483647)::integer;
    v_total := v_total + 1 + mod(v_state, 10);
  end loop;
  return v_total;
end;
$$;

revoke all on function public.game_coin_reward_total(integer, integer)
  from public, anon, authenticated;

-- start_game_run mengembalikan seed yang sama untuk permintaan idempotent.
create or replace function public.start_game_run(p_idempotency_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_existing public.game_entry_fees%rowtype;
  v_fee constant integer := 50;
  v_key text := btrim(coalesce(p_idempotency_key, ''));
  v_balance integer;
  v_coin_seed integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if length(v_key) < 8 or length(v_key) > 128 then
    raise exception 'Idempotency key tidak valid';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
    and role = 'siswa'
    and status = 'aktif'
  for update;

  if not found then
    raise exception 'Siswa aktif tidak ditemukan';
  end if;

  select * into v_existing
  from public.game_entry_fees
  where user_id = v_user_id
    and idempotency_key = v_key
  limit 1;

  if found then
    return jsonb_build_object(
      'charged', false,
      'duplicate', true,
      'entry_fee', v_existing.amount,
      'balance', v_profile.koin,
      'coin_seed', v_existing.coin_seed
    );
  end if;

  if v_profile.koin < v_fee then
    raise exception 'Koin tidak cukup untuk biaya masuk';
  end if;

  v_coin_seed := floor(random() * 2147483646)::integer + 1;

  update public.profiles
  set koin = koin - v_fee
  where id = v_user_id
  returning koin into v_balance;

  insert into public.game_entry_fees (user_id, amount, idempotency_key, coin_seed)
  values (v_user_id, v_fee, v_key, v_coin_seed);

  return jsonb_build_object(
    'charged', true,
    'duplicate', false,
    'entry_fee', v_fee,
    'balance', v_balance,
    'coin_seed', v_coin_seed
  );
end;
$$;

revoke execute on function public.start_game_run(text) from public, anon;
grant execute on function public.start_game_run(text) to authenticated;

-- submit_game_run now uses the server-persisted seed to calculate the exact
-- sum displayed by the client. A retry returns the already-persisted result.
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
  v_key text := nullif(btrim(coalesce(p_idempotency_key, '')), '');
  v_track_coins integer;
  v_bonus_coins integer;
  v_coins integer;
  v_xp integer;
  v_is_new_best boolean;
  v_new_xp integer;
  v_new_level integer;
  v_run_id uuid;
  v_entry_fee integer := 0;
  v_balance integer;
  v_coin_seed integer;
  v_pickups integer;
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

  if v_key is not null then
    select * into v_existing
    from public.game_runs
    where idempotency_key = v_key
      and user_id = v_user_id
    limit 1;

    if found then
      v_bonus_coins := case when v_existing.is_new_best then 50 else 0 end;
      v_track_coins := greatest(0, v_existing.coins_earned - v_bonus_coins);
      select koin into v_balance from public.profiles where id = v_user_id;
      select coalesce(sum(amount), 0) into v_entry_fee
      from public.game_entry_fees
      where user_id = v_user_id
        and idempotency_key = v_key;

      return jsonb_build_object(
        'run_id', v_existing.id,
        'distance', v_existing.distance,
        'track_coins', v_track_coins,
        'bonus_coins', v_bonus_coins,
        'coins_earned', v_existing.coins_earned,
        'xp_earned', v_existing.xp_earned,
        'is_new_best', v_existing.is_new_best,
        'entry_fee', v_entry_fee,
        'balance', v_balance,
        'duplicate', true
      );
    end if;

    select amount, coin_seed
    into v_entry_fee, v_coin_seed
    from public.game_entry_fees
    where user_id = v_user_id
      and idempotency_key = v_key
    limit 1;

    if not found then
      raise exception 'Biaya masuk belum dibayar';
    end if;
  else
    -- Dukungan kompatibilitas klien lama tanpa idempotency key.
    update public.profiles
    set koin = koin - 50
    where id = v_user_id
      and koin >= 50
    returning koin into v_balance;

    if not found then
      raise exception 'Koin tidak cukup untuk biaya masuk';
    end if;
    v_entry_fee := 50;
    v_coin_seed := floor(random() * 2147483646)::integer + 1;
  end if;

  select coalesce(max(distance), 0) < p_distance
  into v_is_new_best
  from public.game_runs
  where user_id = v_user_id;

  v_pickups := floor(p_distance / 50.0)::integer;
  v_track_coins := public.game_coin_reward_total(v_coin_seed, v_pickups);
  v_bonus_coins := case when v_is_new_best then 50 else 0 end;
  v_coins := v_track_coins + v_bonus_coins;
  v_xp := greatest(0, v_pickups * 5);

  insert into public.game_runs (
    user_id, distance, fuel_remaining, finish_reason, duration_seconds,
    coins_earned, xp_earned, is_new_best, started_at, idempotency_key
  ) values (
    v_user_id, p_distance, p_fuel_remaining, p_finish_reason, p_duration_seconds,
    v_coins, v_xp, v_is_new_best, p_started_at, v_key
  ) returning id into v_run_id;

  v_new_xp := v_profile.xp + v_xp;
  v_new_level := greatest(1, 1 + floor(v_new_xp / 500.0)::integer);

  update public.profiles
  set koin = koin + v_coins,
      xp = v_new_xp,
      level = v_new_level
  where id = v_user_id
  returning koin into v_balance;

  return jsonb_build_object(
    'run_id', v_run_id,
    'distance', p_distance,
    'track_coins', v_track_coins,
    'bonus_coins', v_bonus_coins,
    'coins_earned', v_coins,
    'xp_earned', v_xp,
    'is_new_best', v_is_new_best,
    'entry_fee', v_entry_fee,
    'balance', v_balance,
    'duplicate', false
  );
end;
$$;

revoke execute on function public.submit_game_run(integer, integer, text, integer, timestamptz, text)
  from public, anon;
grant execute on function public.submit_game_run(integer, integer, text, integer, timestamptz, text)
  to authenticated;
