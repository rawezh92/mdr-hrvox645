-- Service Times: shared store for entries typed on the website.
-- Safe to run more than once. Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Each entry is encrypted in the browser with the site password before it is sent,
-- so Supabase only ever holds unreadable text.
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  iv text not null,            -- encryption nonce
  payload text not null,       -- the encrypted entry
  archived boolean not null default false   -- true once copied into the cash book
);
alter table public.entries enable row level security;
drop policy if exists "site can read" on public.entries;
create policy "site can read"   on public.entries for select to anon using (true);
drop policy if exists "site can add" on public.entries;
create policy "site can add"    on public.entries for insert to anon with check (true);
drop policy if exists "site can archive" on public.entries;
create policy "site can archive" on public.entries for update to anon using (true) with check (true);
-- No delete policy: nothing can be erased from the website.
-- Newer Supabase projects do not give the website's role access to new tables automatically:
grant select, insert, update on public.entries to anon;

-- Private share links (an apartment statement sent to a manager or resident).
-- Each statement is encrypted with its own random key, which exists only in the link.
create table if not exists public.shares (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  iv text not null,
  payload text not null
);
alter table public.shares enable row level security;
drop policy if exists "read a share" on public.shares;
create policy "read a share" on public.shares for select to anon using (true);
drop policy if exists "make a share" on public.shares;
create policy "make a share" on public.shares for insert to anon with check (true);
grant select, insert on public.shares to anon;
notify pgrst, 'reload schema';

-- Short running receipt numbers (ST-0001, ST-0002 ...) shared by every device.
create table if not exists public.receipt_numbers (
  no bigint generated always as identity primary key,
  made_at timestamptz not null default now()
);
alter table public.receipt_numbers enable row level security;
drop policy if exists "take a number" on public.receipt_numbers;
create policy "take a number" on public.receipt_numbers for insert to anon with check (true);
drop policy if exists "see a number" on public.receipt_numbers;
create policy "see a number" on public.receipt_numbers for select to anon using (true);
grant select, insert on public.receipt_numbers to anon;
notify pgrst, 'reload schema';

-- Meter readings from phones: see supabase/meter.sql (run it as well).
