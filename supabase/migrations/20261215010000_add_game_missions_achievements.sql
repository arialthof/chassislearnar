-- ==========================================================================
-- ChassisLearnAr — Game missions & achievements (Tahap 7-8)
-- ==========================================================================

create table if not exists public.game_achievements (
  code text primary key,
  title text not null,
  description text not null,
  icon text not null default 'trophy',
  reward_coins integer not null default 0 check (reward_coins >= 0),
  reward_xp integer not null default 0 check (reward_xp >= 0),
  target_distance integer,
  target_runs integer,
  target_total_distance integer,
  target_component_levels integer,
  created_at timestamptz not null default now()
);

create table if not exists public.game_student_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_code text not null references public.game_achievements (code) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_code)
);

create table if not exists public.game_missions (
  code text primary key,
  title text not null,
  description text not null,
  target_value integer not null check (target_value > 0),
  reward_coins integer not null default 0 check (reward_coins >= 0),
  reward_xp integer not null default 0 check (reward_xp >= 0),
  kind text not null check (kind in ('distance', 'runs', 'quiz_correct', 'upgrade_level', 'total_distance')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.game_achievements enable row level security;
alter table public.game_student_achievements enable row level security;
alter table public.game_missions enable row level security;

grant select on public.game_achievements to authenticated;
grant select on public.game_missions to authenticated;
grant select on public.game_student_achievements to authenticated;

revoke insert, update, delete on public.game_student_achievements from anon, authenticated;

create policy "game_achievements_read_public"
  on public.game_achievements for select to authenticated
  using (true);

create policy "game_missions_read_active"
  on public.game_missions for select to authenticated
  using (active = true or public.is_guru());

create policy "game_student_achievements_read_own_or_guru"
  on public.game_student_achievements for select to authenticated
  using (user_id = auth.uid() or public.is_guru());

insert into public.game_achievements (
  code, title, description, icon, reward_coins, reward_xp,
  target_distance, target_runs, target_total_distance, target_component_levels
)
values
  ('first_ride', 'First Ride', 'Selesaikan lintasan pertama.', 'flag', 25, 20, null, 1, null, null),
  ('distance_500', 'Jarak 500 m', 'Capai jarak 500 meter dalam satu lintasan.', 'route', 50, 40, 500, null, null, null),
  ('distance_1000', 'Jarak 1.000 m', 'Capai jarak 1.000 meter dalam satu lintasan.', 'mountain', 100, 80, 1000, null, null, null),
  ('distance_5000', 'Jarak 5.000 m', 'Capai jarak 5.000 meter dalam satu lintasan.', 'trophy', 500, 300, 5000, null, null, null),
  ('suspensi_master', 'Master Suspensi', 'Naikkan suspensi hingga level 5.', 'waves', 100, 60, null, null, null, 5),
  ('rem_master', 'Master Rem', 'Naikkan rem hingga level 5.', 'disc-3', 100, 60, null, null, null, 5),
  ('kemudi_master', 'Master Kemudi', 'Naikkan kemudi hingga level 5.', 'steering-wheel', 100, 60, null, null, null, 5),
  ('roda_master', 'Master Roda', 'Naikkan roda hingga level 5.', 'circle-dot', 100, 60, null, null, null, 5)
  on conflict (code) do update set
    title = excluded.title,
    description = excluded.description,
    icon = excluded.icon,
    reward_coins = excluded.reward_coins,
    reward_xp = excluded.reward_xp,
    target_distance = excluded.target_distance,
    target_runs = excluded.target_runs,
    target_total_distance = excluded.target_total_distance,
    target_component_levels = excluded.target_component_levels;

insert into public.game_missions (
  code, title, description, target_value, reward_coins, reward_xp, kind, active
)
values
  ('daily_run', 'Uji Harian', 'Selesaikan satu lintasan hari ini.', 1, 25, 20, 'runs', true),
  ('daily_distance', 'Jelajah 500 m', 'Capai total 500 meter hari ini.', 500, 50, 40, 'total_distance', true),
  ('daily_quiz', 'Kuis Komponen', 'Jawab satu kuis komponen dengan benar hari ini.', 1, 40, 30, 'quiz_correct', true),
  ('daily_upgrade', 'Rawat Chassis', 'Naikkan satu komponen hari ini.', 1, 50, 40, 'upgrade_level', true)
  on conflict (code) do update set
    title = excluded.title,
    description = excluded.description,
    target_value = excluded.target_value,
    reward_coins = excluded.reward_coins,
    reward_xp = excluded.reward_xp,
    kind = excluded.kind,
    active = true;

comment on table public.game_achievements is
  'Katalog pencapaian game Chassis Garage.';
comment on table public.game_missions is
  'Misi harian atau progres game yang dapat diklaim pada tahap berikutnya.';
comment on table public.game_student_achievements is
  'Pencapaian yang sudah dibuka oleh siswa.';
