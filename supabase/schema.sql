-- Ledger Personal Budgeting App — Supabase PostgreSQL Schema
-- Run this SQL in your Supabase Dashboard: SQL Editor -> New query -> Run

-- 1. Helper function to automatically update updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Monthly budgets table (supports both 'planned' and 'actual' dashboards)
create table if not exists public.months (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'planned' check (kind in ('planned', 'actual')),
  year integer not null check (year >= 2000 and year <= 2100),
  month integer not null check (month >= 1 and month <= 12),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint months_user_kind_year_month_unique unique (user_id, kind, year, month)
);

-- 3. Income and expense entries table
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  month_id uuid not null references public.months(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  name text not null check (char_length(trim(name)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Indexes for fast queries
create index if not exists idx_months_user_period
  on public.months (user_id, year desc, month desc);

create index if not exists idx_entries_month_created
  on public.entries (month_id, created_at asc);

create index if not exists idx_entries_user
  on public.entries (user_id);

-- 5. Triggers for updated_at
drop trigger if exists trg_months_updated_at on public.months;
create trigger trg_months_updated_at
  before update on public.months
  for each row execute function public.set_updated_at();

drop trigger if exists trg_entries_updated_at on public.entries;
create trigger trg_entries_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

-- 6. Grant table permissions to authenticated users (RLS policies below restrict rows per user)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.months to authenticated;
grant select, insert, update, delete on public.entries to authenticated;

-- 7. Enable Row Level Security (RLS)
alter table public.months enable row level security;
alter table public.entries enable row level security;

-- 7. RLS Policies for months
drop policy if exists "Users can view their own months" on public.months;
create policy "Users can view their own months"
  on public.months for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own months" on public.months;
create policy "Users can insert their own months"
  on public.months for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own months" on public.months;
create policy "Users can update their own months"
  on public.months for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own months" on public.months;
create policy "Users can delete their own months"
  on public.months for delete
  using (auth.uid() = user_id);

-- 8. RLS Policies for entries
drop policy if exists "Users can view their own entries" on public.entries;
create policy "Users can view their own entries"
  on public.entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own entries" on public.entries;
create policy "Users can insert their own entries"
  on public.entries for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.months m
      where m.id = month_id and m.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update their own entries" on public.entries;
create policy "Users can update their own entries"
  on public.entries for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.months m
      where m.id = month_id and m.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete their own entries" on public.entries;
create policy "Users can delete their own entries"
  on public.entries for delete
  using (auth.uid() = user_id);

-- 9. Standalone big expenses table (not tied to a single month)
create table if not exists public.big_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) > 0),
  amount numeric(14, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_big_expenses_user_created
  on public.big_expenses (user_id, created_at desc);

drop trigger if exists trg_big_expenses_updated_at on public.big_expenses;
create trigger trg_big_expenses_updated_at
  before update on public.big_expenses
  for each row execute function public.set_updated_at();

grant select, insert, update, delete on public.big_expenses to authenticated;

alter table public.big_expenses enable row level security;

drop policy if exists "Users can view their own big expenses" on public.big_expenses;
create policy "Users can view their own big expenses"
  on public.big_expenses for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own big expenses" on public.big_expenses;
create policy "Users can insert their own big expenses"
  on public.big_expenses for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own big expenses" on public.big_expenses;
create policy "Users can update their own big expenses"
  on public.big_expenses for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own big expenses" on public.big_expenses;
create policy "Users can delete their own big expenses"
  on public.big_expenses for delete
  using (auth.uid() = user_id);
