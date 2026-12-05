-- Service Times: logins managed from the Admin page (new passwords and meter-reader PINs).
-- Safe to run more than once. Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Each row holds the site keys locked with one person's password or PIN (PBKDF2 + AES-GCM), made in the
-- admin's browser. Nobody can read the keys from a row without that password. Rows can be added, never changed
-- or deleted from the website, so a newer row for the same person is used first.
create table if not exists public.login_slots (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('user', 'reader')),
  name text not null check (char_length(name) between 1 and 40),
  slot jsonb not null,
  client text not null default 'qaiwan-mirador'   -- ready for more buildings later
);
alter table public.login_slots enable row level security;
drop policy if exists "logins can be read" on public.login_slots;
create policy "logins can be read" on public.login_slots for select to anon using (true);
drop policy if exists "admin can add a login" on public.login_slots;
create policy "admin can add a login" on public.login_slots for insert to anon
  with check (slot ? 'salt' and slot ? 'iv' and slot ? 'ct' and slot ? 'iter' and (slot->>'iter')::int >= 300000);
grant select, insert on public.login_slots to anon;
notify pgrst, 'reload schema';
