-- Service Times: meter readings from phones (meter.html) and end-of-shift cash counts. Safe to run more than once.
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Readings and photos are encrypted in the phone before they are sent, so Supabase holds only unreadable text.
create table if not exists public.meter_readings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  iv text not null,                 -- encryption nonce
  payload text not null,            -- the encrypted reading (apartment, month, number, who, photo link)
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_iv text,                   -- encrypted review (who approved, corrections)
  review_payload text,
  reviewed_at timestamptz
);
alter table public.meter_readings enable row level security;
drop policy if exists "readers can see" on public.meter_readings;
create policy "readers can see" on public.meter_readings for select to anon using (true);
drop policy if exists "readers can add" on public.meter_readings;
create policy "readers can add" on public.meter_readings for insert to anon with check (status = 'pending' and review_payload is null);
drop policy if exists "managers can review" on public.meter_readings;
create policy "managers can review" on public.meter_readings for update to anon using (true) with check (true);
-- No delete policy: nothing can be erased from the website.
grant select, insert, update on public.meter_readings to anon;

-- Photo storage (encrypted files, at most 3 MB each).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meter-photos', 'meter-photos', false, 3145728, array['application/octet-stream'])
on conflict (id) do nothing;
drop policy if exists "meter photos add" on storage.objects;
create policy "meter photos add" on storage.objects for insert to anon with check (bucket_id = 'meter-photos');
drop policy if exists "meter photos read" on storage.objects;
create policy "meter photos read" on storage.objects for select to anon using (bucket_id = 'meter-photos');
notify pgrst, 'reload schema';

-- End-of-shift cash counts (encrypted like entries). Can be added and read, never changed or deleted.
create table if not exists public.shift_counts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  iv text not null,
  payload text not null
);
alter table public.shift_counts enable row level security;
drop policy if exists "staff can see counts" on public.shift_counts;
create policy "staff can see counts" on public.shift_counts for select to anon using (true);
drop policy if exists "staff can add counts" on public.shift_counts;
create policy "staff can add counts" on public.shift_counts for insert to anon with check (true);
grant select, insert on public.shift_counts to anon;
notify pgrst, 'reload schema';
