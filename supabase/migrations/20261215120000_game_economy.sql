-- ==========================================================================
-- ChassisLearnAr — Ekonomi inti Chassis Garage (CR-004)
-- - Saldo awal siswa 500 koin
-- - Biaya masuk 50 koin melalui RPC start_game_run
-- - Koin lintasan 5 koin per 50 meter + bonus rekor 50 koin
-- - Kuis isi koin 100 koin saat saldo kurang dari 50 koin
-- - Perbaikan view soal_siswa dan trigger profil untuk RPC security definer
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. Saldo awal dan perbaikan keamanan profil/progres
-- --------------------------------------------------------------------------

alter table public.profiles alter column koin set default 500;

update public.profiles p
set koin = 500
where p.role = 'siswa'
  and p.koin = 0
  and not exists (
    select 1
    from public.game_runs r
    where r.user_id = p.id
  );

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- RPC security definer berjalan sebagai pemilik fungsi (postgres). Siswa
  -- yang mengubah tabel langsung berjalan sebagai role authenticated/anon.
  if auth.uid() is not null
    and current_user in ('authenticated', 'anon')
    and not public.is_guru()
  then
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

revoke execute on function public.protect_profile_fields()
  from public, anon, authenticated;

-- Siswa hanya boleh membaca progres garasi. Perubahan level hanya lewat RPC.
drop policy if exists "game_upsert_own" on public.game_progress;
drop policy if exists "game_update_own" on public.game_progress;
revoke insert, update, delete on public.game_progress from anon, authenticated;

-- --------------------------------------------------------------------------
-- 2. View soal siswa: sertakan pembahasan tanpa membuka kunci jawaban
-- --------------------------------------------------------------------------

create or replace view public.soal_siswa as
select
  s.id,
  s.kuis_id,
  s.pertanyaan,
  s.gambar_url,
  s.opsi,
  s.poin,
  s.urutan,
  s.pembahasan
from public.soal s
join public.kuis k on k.id = s.kuis_id
where k.published = true;

grant select on public.soal_siswa to authenticated;

-- --------------------------------------------------------------------------
-- 3. Biaya masuk lintasan
-- --------------------------------------------------------------------------

create table if not exists public.game_entry_fees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount >= 0),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists game_entry_fees_user_created_idx
  on public.game_entry_fees (user_id, created_at desc);

alter table public.game_entry_fees enable row level security;
revoke all on public.game_entry_fees from anon, authenticated;
grant select on public.game_entry_fees to authenticated;

drop policy if exists "game_entry_fees_read_own_or_guru" on public.game_entry_fees;
create policy "game_entry_fees_read_own_or_guru"
  on public.game_entry_fees for select to authenticated
  using (user_id = auth.uid() or public.is_guru());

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
      'balance', v_profile.koin
    );
  end if;

  if v_profile.koin < v_fee then
    raise exception 'Koin tidak cukup untuk biaya masuk';
  end if;

  update public.profiles
  set koin = koin - v_fee
  where id = v_user_id
  returning koin into v_balance;

  insert into public.game_entry_fees (user_id, amount, idempotency_key)
  values (v_user_id, v_fee, v_key);

  return jsonb_build_object(
    'charged', true,
    'duplicate', false,
    'entry_fee', v_fee,
    'balance', v_balance
  );
end;
$$;

revoke execute on function public.start_game_run(text) from public, anon;
grant execute on function public.start_game_run(text) to authenticated;

-- --------------------------------------------------------------------------
-- 4. Submit hasil lintasan: biaya masuk + koin lintasan + bonus rekor
-- --------------------------------------------------------------------------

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
  v_existing_track integer;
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

  -- Idempotency: hasil yang sama tidak menagih atau memberi reward dua kali.
  if v_key is not null then
    select * into v_existing
    from public.game_runs
    where idempotency_key = v_key
      and user_id = v_user_id
    limit 1;

    if found then
      v_existing_track := greatest(0, floor(v_existing.distance / 50.0)::integer * 5);
      select koin into v_balance from public.profiles where id = v_user_id;
      select coalesce(sum(amount), 0) into v_entry_fee
      from public.game_entry_fees
      where user_id = v_user_id
        and idempotency_key = v_key;

      return jsonb_build_object(
        'run_id', v_existing.id,
        'distance', v_existing.distance,
        'track_coins', v_existing_track,
        'bonus_coins', greatest(0, v_existing.coins_earned - v_existing_track),
        'coins_earned', v_existing.coins_earned,
        'xp_earned', v_existing.xp_earned,
        'is_new_best', v_existing.is_new_best,
        'entry_fee', v_entry_fee,
        'balance', v_balance,
        'duplicate', true
      );
    end if;

    select amount into v_entry_fee
    from public.game_entry_fees
    where user_id = v_user_id
      and idempotency_key = v_key
    limit 1;

    if not found then
      raise exception 'Biaya masuk belum dibayar';
    end if;
  else
    -- Klien lama tanpa idempotency key: tagih biaya masuk saat submit.
    update public.profiles
    set koin = koin - 50
    where id = v_user_id
      and koin >= 50
    returning koin into v_balance;

    if not found then
      raise exception 'Koin tidak cukup untuk biaya masuk';
    end if;
    v_entry_fee := 50;
  end if;

  select coalesce(max(distance), 0) < p_distance
  into v_is_new_best
  from public.game_runs
  where user_id = v_user_id;

  v_track_coins := greatest(0, floor(p_distance / 50.0)::integer * 5);
  v_bonus_coins := case when v_is_new_best then 50 else 0 end;
  v_coins := v_track_coins + v_bonus_coins;
  v_xp := greatest(0, floor(p_distance / 50.0)::integer * 5);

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

-- --------------------------------------------------------------------------
-- 5. Kuis isi koin: 100 koin saat saldo kurang dari biaya masuk
-- --------------------------------------------------------------------------

create or replace function public.submit_coin_quiz(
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
  v_profile public.profiles%rowtype;
  v_correct_answer text;
  v_correct boolean;
  v_reward constant integer := 100;
  v_balance integer;
  v_coin_quiz_id constant uuid := '10000000-0000-0000-0000-000000000010';
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_quiz_id is distinct from v_coin_quiz_id then
    raise exception 'Kuis tidak valid';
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

  v_correct := btrim(coalesce(p_answer, '')) = btrim(v_correct_answer);

  if not v_correct then
    return jsonb_build_object(
      'answer_correct', false,
      'coins_earned', 0,
      'balance', v_profile.koin,
      'reason', 'jawaban_salah'
    );
  end if;

  if v_profile.koin >= 50 then
    return jsonb_build_object(
      'answer_correct', true,
      'coins_earned', 0,
      'balance', v_profile.koin,
      'reason', 'koin_cukup'
    );
  end if;

  update public.profiles
  set koin = koin + v_reward
  where id = v_user_id
  returning koin into v_balance;

  return jsonb_build_object(
    'answer_correct', true,
    'coins_earned', v_reward,
    'balance', v_balance,
    'reason', 'berhasil'
  );
end;
$$;

revoke execute on function public.submit_coin_quiz(uuid, uuid, text) from public, anon;
grant execute on function public.submit_coin_quiz(uuid, uuid, text) to authenticated;

-- --------------------------------------------------------------------------
-- 6. Bank soal: 3 soal per komponen + 5 soal kuis isi koin
-- --------------------------------------------------------------------------

insert into public.kuis (id, judul, deskripsi, durasi_menit, published)
values (
  '10000000-0000-0000-0000-000000000010',
  'Kuis Isi Koin',
  'Kuis singkat untuk menambah 100 koin saat saldo kurang dari 50 koin.',
  5,
  true
)
on conflict (id) do update set
  judul = excluded.judul,
  deskripsi = excluded.deskripsi,
  durasi_menit = excluded.durasi_menit,
  published = true;

insert into public.soal (
  id, kuis_id, pertanyaan, opsi, jawaban_benar, pembahasan, poin, urutan
)
values
  -- Suspensi
  (
    '20000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000001',
    'Komponen suspensi yang berbentuk pegas ulir dan menahan beban kendaraan adalah...',
    '["Coil spring","Stabilizer bar","Ball joint","Tie rod"]'::jsonb,
    'Coil spring',
    'Coil spring adalah pegas ulir yang menahan beban kendaraan dan bekerja bersama shock absorber meredam getaran.',
    40,
    2
  ),
  (
    '20000000-0000-0000-0000-000000000006',
    '10000000-0000-0000-0000-000000000001',
    'Fungsi stabilizer bar pada sistem suspensi adalah...',
    '["Mengurangi kemiringan bodi saat menikung","Menambah tenaga mesin","Mendinginkan kampas rem","Mengatur campuran bahan bakar"]'::jsonb,
    'Mengurangi kemiringan bodi saat menikung',
    'Stabilizer bar menghubungkan sisi kiri dan kanan suspensi untuk menekan kemiringan bodi saat kendaraan menikung.',
    40,
    3
  ),
  -- Rem
  (
    '20000000-0000-0000-0000-000000000007',
    '10000000-0000-0000-0000-000000000002',
    'Komponen rem cakram yang menjepit piringan saat pengereman adalah...',
    '["Kaliper","Master silinder","Booster","Tromol"]'::jsonb,
    'Kaliper',
    'Kaliper menekan kampas rem ke piringan cakram sehingga kendaraan melambat.',
    40,
    2
  ),
  (
    '20000000-0000-0000-0000-000000000008',
    '10000000-0000-0000-0000-000000000002',
    'Cara kerja rem tromol adalah...',
    '["Mendorong sepatu rem ke permukaan tromol","Menjepit piringan cakram","Mengurangi tekanan angin ban","Memutus aliran bahan bakar"]'::jsonb,
    'Mendorong sepatu rem ke permukaan tromol',
    'Rem tromol bekerja dengan mendorong sepatu rem agar bergesekan dengan bagian dalam tromol.',
    40,
    3
  ),
  -- Kemudi
  (
    '20000000-0000-0000-0000-000000000009',
    '10000000-0000-0000-0000-000000000003',
    'Tipe kemudi yang menggunakan batang rak bergerigi adalah...',
    '["Rack and pinion","Recirculating ball","Worm and roller","Cam and lever"]'::jsonb,
    'Rack and pinion',
    'Rack and pinion mengubah putaran pinion menjadi gerakan lurus pada rak untuk membelokkan roda depan.',
    40,
    2
  ),
  (
    '20000000-0000-0000-0000-000000000010',
    '10000000-0000-0000-0000-000000000003',
    'Komponen yang menghubungkan mekanisme kemudi ke roda depan adalah...',
    '["Tie rod","Poros propeller","Knalpot","Alternator"]'::jsonb,
    'Tie rod',
    'Tie rod meneruskan gerakan dari rak kemudi ke lengan kemudi pada roda depan.',
    40,
    3
  ),
  -- Roda
  (
    '20000000-0000-0000-0000-000000000011',
    '10000000-0000-0000-0000-000000000004',
    'Pola tapak ban yang dalam berfungsi untuk...',
    '["Meningkatkan cengkeraman dan membuang air","Mengurangi berat kendaraan","Menambah tenaga mesin","Mendinginkan radiator"]'::jsonb,
    'Meningkatkan cengkeraman dan membuang air',
    'Pola tapak membantu ban mencengkeram permukaan dan mengalirkan air agar tidak mudah selip.',
    40,
    2
  ),
  (
    '20000000-0000-0000-0000-000000000012',
    '10000000-0000-0000-0000-000000000004',
    'Tujuan rotasi ban secara berkala adalah...',
    '["Menyamakan keausan ban","Menambah tekanan angin","Memperbesar ukuran velg","Mengurangi diameter ban"]'::jsonb,
    'Menyamakan keausan ban',
    'Rotasi ban memindahkan posisi ban agar keausan lebih merata dan usia pakai ban lebih panjang.',
    40,
    3
  ),
  -- Kuis isi koin
  (
    '20000000-0000-0000-0000-000000000013',
    '10000000-0000-0000-0000-000000000010',
    'Sistem yang meneruskan tenaga mesin ke roda penggerak adalah...',
    '["Sistem pemindah tenaga","Sistem rem","Sistem kemudi","Sistem suspensi"]'::jsonb,
    'Sistem pemindah tenaga',
    'Sistem pemindah tenaga menyalurkan tenaga dari mesin melalui kopling, transmisi, dan poros ke roda penggerak.',
    20,
    1
  ),
  (
    '20000000-0000-0000-0000-000000000014',
    '10000000-0000-0000-0000-000000000010',
    'Komponen yang menghubungkan mesin dengan transmisi pada kendaraan manual adalah...',
    '["Kopling","Radiator","Alternator","Karburator"]'::jsonb,
    'Kopling',
    'Kopling memutus dan menyambung aliran tenaga dari mesin ke transmisi saat kendaraan mulai bergerak atau berpindah gigi.',
    20,
    2
  ),
  (
    '20000000-0000-0000-0000-000000000015',
    '10000000-0000-0000-0000-000000000010',
    'Fungsi differential pada kendaraan adalah...',
    '["Memungkinkan roda penggerak berputar dengan kecepatan berbeda saat menikung","Mengerem kendaraan","Mendinginkan oli mesin","Mengatur lampu depan"]'::jsonb,
    'Memungkinkan roda penggerak berputar dengan kecepatan berbeda saat menikung',
    'Differential menyesuaikan putaran roda kiri dan kanan agar kendaraan dapat menikung tanpa roda tergelincir.',
    20,
    3
  ),
  (
    '20000000-0000-0000-0000-000000000016',
    '10000000-0000-0000-0000-000000000010',
    'Sistem yang menopang berat kendaraan dan meredam kejutan dari jalan adalah...',
    '["Suspensi","Rem","Kemudi","Pengapian"]'::jsonb,
    'Suspensi',
    'Suspensi menopang beban kendaraan sekaligus meredam getaran dan kejutan dari permukaan jalan.',
    20,
    4
  ),
  (
    '20000000-0000-0000-0000-000000000017',
    '10000000-0000-0000-0000-000000000010',
    'Bagian chassis yang menjadi rangka utama kendaraan adalah...',
    '["Frame","Bumper","Kaca spion","Jok"]'::jsonb,
    'Frame',
    'Frame adalah rangka utama yang menopang mesin, kabin, dan komponen chassis lainnya.',
    20,
    5
  )
on conflict (id) do update set
  kuis_id = excluded.kuis_id,
  pertanyaan = excluded.pertanyaan,
  opsi = excluded.opsi,
  jawaban_benar = excluded.jawaban_benar,
  pembahasan = excluded.pembahasan,
  poin = excluded.poin,
  urutan = excluded.urutan;

comment on table public.game_entry_fees is
  'Biaya masuk lintasan Chassis Garage yang sudah dibayar per idempotency key.';
