-- ==============================================================================
-- Flooo Database Schema for Supabase
-- Cycle, Fertility, Pregnancy & Perimenopause Tracker
-- ==============================================================================

-- 1. Enable UUID Extension
create extension if not exists "uuid-ossp";

-- ==============================================================================
-- 2. Health Profiles (User Baseline, Goals, Preferences)
-- ==============================================================================
create table if not exists public.health_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version int default 2,
  display_name text,
  birth_year int,
  primary_goal text default 'cycle',
  goals jsonb default '["cycle"]'::jsonb,
  cycle jsonb default '{}'::jsonb,
  reproductive jsonb default '{}'::jsonb,
  conditions jsonb default '[]'::jsonb,
  wellbeing jsonb default '{}'::jsonb,
  biometrics jsonb default '{}'::jsonb,
  permissions jsonb default '{}'::jsonb,
  privacy jsonb default '{}'::jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null
);

-- ==============================================================================
-- 3. Daily Logs (Time-series symptom & cycle events)
-- ==============================================================================
create table if not exists public.daily_logs (
  user_id uuid references auth.users(id) on delete cascade not null,
  date date not null,
  check_in_complete boolean default false,
  flow text,
  period_start boolean default false,
  symptoms jsonb default '[]'::jsonb,
  symptom_ratings jsonb default '{}'::jsonb,
  moods jsonb default '[]'::jsonb,
  events jsonb default '[]'::jsonb,
  discharge text,
  sex text,
  intimacy_events jsonb default '[]'::jsonb,
  pregnancy_test text,
  digestion jsonb default '[]'::jsonb,
  activities jsonb default '[]'::jsonb,
  lifestyle jsonb default '[]'::jsonb,
  bbt int,
  opk text,
  weight_kg numeric(5,2),
  water_ml int,
  sleep_minutes int,
  steps int,
  notes text,
  health_imports jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, date)
);

-- ==============================================================================
-- 4. Period Cycles (Materialized consecutive flow ranges)
-- ==============================================================================
create table if not exists public.cycles (
  user_id uuid references auth.users(id) on delete cascade not null,
  start_date date not null,
  end_date date,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, start_date)
);

-- ==============================================================================
-- 5. User Settings (Key-Value configuration)
-- ==============================================================================
create table if not exists public.user_settings (
  user_id uuid references auth.users(id) on delete cascade not null,
  key text not null,
  value text not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, key)
);

-- ==============================================================================
-- 6. Medication & Contraception Regimens
-- ==============================================================================
create table if not exists public.regimen_records (
  user_id uuid references auth.users(id) on delete cascade not null,
  id text not null,
  method text not null,
  start_date date not null,
  end_date date,
  data jsonb default '{}'::jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, id)
);

-- ==============================================================================
-- 7. Missed Dose Events
-- ==============================================================================
create table if not exists public.missed_dose_events (
  user_id uuid references auth.users(id) on delete cascade not null,
  id text not null,
  regimen_id text not null,
  date date not null,
  data jsonb default '{}'::jsonb,
  created_at timestamptz default timezone('utc'::text, now()) not null,
  updated_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, id)
);

-- ==============================================================================
-- 8. Content Bookmarks
-- ==============================================================================
create table if not exists public.content_bookmarks (
  user_id uuid references auth.users(id) on delete cascade not null,
  slug text not null,
  saved_at timestamptz default timezone('utc'::text, now()) not null,
  primary key (user_id, slug)
);

-- ==============================================================================
-- 9. Row Level Security (RLS) Policies
-- ==============================================================================
alter table public.health_profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.cycles enable row level security;
alter table public.user_settings enable row level security;
alter table public.regimen_records enable row level security;
alter table public.missed_dose_events enable row level security;
alter table public.content_bookmarks enable row level security;

-- Health Profiles Policies
create policy "Users can read own health profile" on public.health_profiles
  for select using (auth.uid() = user_id);

create policy "Users can insert own health profile" on public.health_profiles
  for insert with check (auth.uid() = user_id);

create policy "Users can update own health profile" on public.health_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own health profile" on public.health_profiles
  for delete using (auth.uid() = user_id);

-- Daily Logs Policies
create policy "Users can read own daily logs" on public.daily_logs
  for select using (auth.uid() = user_id);

create policy "Users can insert own daily logs" on public.daily_logs
  for insert with check (auth.uid() = user_id);

create policy "Users can update own daily logs" on public.daily_logs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own daily logs" on public.daily_logs
  for delete using (auth.uid() = user_id);

-- Cycles Policies
create policy "Users can read own cycles" on public.cycles
  for select using (auth.uid() = user_id);

create policy "Users can insert own cycles" on public.cycles
  for insert with check (auth.uid() = user_id);

create policy "Users can update own cycles" on public.cycles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own cycles" on public.cycles
  for delete using (auth.uid() = user_id);

-- User Settings Policies
create policy "Users can read own settings" on public.user_settings
  for select using (auth.uid() = user_id);

create policy "Users can insert own settings" on public.user_settings
  for insert with check (auth.uid() = user_id);

create policy "Users can update own settings" on public.user_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own settings" on public.user_settings
  for delete using (auth.uid() = user_id);

-- Regimen Records Policies
create policy "Users can read own regimen records" on public.regimen_records
  for select using (auth.uid() = user_id);

create policy "Users can insert own regimen records" on public.regimen_records
  for insert with check (auth.uid() = user_id);

create policy "Users can update own regimen records" on public.regimen_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own regimen records" on public.regimen_records
  for delete using (auth.uid() = user_id);

-- Missed Dose Events Policies
create policy "Users can read own missed dose events" on public.missed_dose_events
  for select using (auth.uid() = user_id);

create policy "Users can insert own missed dose events" on public.missed_dose_events
  for insert with check (auth.uid() = user_id);

create policy "Users can update own missed dose events" on public.missed_dose_events
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own missed dose events" on public.missed_dose_events
  for delete using (auth.uid() = user_id);

-- Content Bookmarks Policies
create policy "Users can read own bookmarks" on public.content_bookmarks
  for select using (auth.uid() = user_id);

create policy "Users can insert own bookmarks" on public.content_bookmarks
  for insert with check (auth.uid() = user_id);

create policy "Users can update own bookmarks" on public.content_bookmarks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can delete own bookmarks" on public.content_bookmarks
  for delete using (auth.uid() = user_id);

-- ==============================================================================
-- 10. Auto-update Timestamp Triggers
-- ==============================================================================
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$ language plpgsql;

create or replace trigger set_health_profiles_updated_at
  before update on public.health_profiles
  for each row execute function public.handle_updated_at();

create or replace trigger set_daily_logs_updated_at
  before update on public.daily_logs
  for each row execute function public.handle_updated_at();

create or replace trigger set_cycles_updated_at
  before update on public.cycles
  for each row execute function public.handle_updated_at();

create or replace trigger set_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.handle_updated_at();

create or replace trigger set_regimen_records_updated_at
  before update on public.regimen_records
  for each row execute function public.handle_updated_at();

create or replace trigger set_missed_dose_events_updated_at
  before update on public.missed_dose_events
  for each row execute function public.handle_updated_at();
