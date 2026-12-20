-- Guided brewing: recipe amounts, ordered steps and a personal brew log.
-- Additive only: nothing existing is dropped or rewritten.

alter table public.brews
  add column if not exists coffee_dose_grams numeric(6,2),
  add column if not exists water_grams numeric(7,2),
  add column if not exists yield_servings integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'brews_coffee_dose_grams_range') then
    alter table public.brews add constraint brews_coffee_dose_grams_range
      check (coffee_dose_grams is null or (coffee_dose_grams > 0 and coffee_dose_grams <= 2000));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'brews_water_grams_range') then
    alter table public.brews add constraint brews_water_grams_range
      check (water_grams is null or (water_grams > 0 and water_grams <= 20000));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'brews_yield_servings_range') then
    alter table public.brews add constraint brews_yield_servings_range
      check (yield_servings is null or (yield_servings between 1 and 50));
  end if;
end $$;

create table if not exists public.brew_steps (
  id uuid primary key default gen_random_uuid(),
  brew_id uuid not null references public.brews(id) on delete cascade,
  position integer not null check (position >= 0),
  kind text not null default 'pour' check (kind in ('prep', 'bloom', 'pour', 'stir', 'wait', 'press', 'finish')),
  title text not null check (char_length(title) between 1 and 80),
  instruction text check (instruction is null or char_length(instruction) <= 600),
  duration_seconds integer not null default 0 check (duration_seconds between 0 and 86400),
  water_grams numeric(7,2) check (water_grams is null or (water_grams > 0 and water_grams <= 20000)),
  created_at timestamptz not null default now(),
  unique (brew_id, position)
);

create table if not exists public.brew_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  brew_id uuid references public.brews(id) on delete set null,
  brew_name text not null check (char_length(brew_name) between 1 and 120),
  brew_method text not null check (char_length(brew_method) between 1 and 80),
  coffee_dose_grams numeric(6,2) check (coffee_dose_grams is null or coffee_dose_grams > 0),
  water_grams numeric(7,2) check (water_grams is null or water_grams > 0),
  duration_seconds integer not null check (duration_seconds between 0 and 172800),
  rating smallint check (rating is null or rating between 1 and 5),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists idx_brew_sessions_user_created on public.brew_sessions(user_id, created_at desc);
create index if not exists idx_brew_sessions_brew on public.brew_sessions(brew_id);

alter table public.brew_steps enable row level security;
alter table public.brew_sessions enable row level security;

-- Steps are visible exactly when their brew is: the subquery runs under the caller's RLS on brews.
drop policy if exists "brew_steps_read_with_brew" on public.brew_steps;
create policy "brew_steps_read_with_brew" on public.brew_steps
for select
using (exists (select 1 from public.brews b where b.id = brew_steps.brew_id));

drop policy if exists "brew_steps_write_owner_or_moderator" on public.brew_steps;
create policy "brew_steps_write_owner_or_moderator" on public.brew_steps
for all
using (
  exists (
    select 1 from public.brews b
    where b.id = brew_steps.brew_id
      and (b.owner_id = auth.uid() or public.has_permission(auth.uid(), 'brews', 'moderate'))
  )
)
with check (
  exists (
    select 1 from public.brews b
    where b.id = brew_steps.brew_id
      and (b.owner_id = auth.uid() or public.has_permission(auth.uid(), 'brews', 'moderate'))
  )
);

drop policy if exists "brew_sessions_owner_read" on public.brew_sessions;
create policy "brew_sessions_owner_read" on public.brew_sessions
for select using (auth.uid() = user_id);

drop policy if exists "brew_sessions_owner_insert" on public.brew_sessions;
create policy "brew_sessions_owner_insert" on public.brew_sessions
for insert with check (auth.uid() = user_id and public.is_active(auth.uid()));

drop policy if exists "brew_sessions_owner_delete" on public.brew_sessions;
create policy "brew_sessions_owner_delete" on public.brew_sessions
for delete using (auth.uid() = user_id);

grant select on public.brew_steps to anon, authenticated;
grant insert, update, delete on public.brew_steps to authenticated;
grant select, insert, delete on public.brew_sessions to authenticated;
