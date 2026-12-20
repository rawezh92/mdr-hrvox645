-- Hardening (20 Dec 2026): the public site key may only hide/unhide entries and review meter readings.
-- It can no longer change an entry's content, and every change is kept in change_log (not readable with the public key).
revoke update on public.entries from anon;
grant update (archived) on public.entries to anon;
revoke update on public.meter_readings from anon;
grant update (status, review_iv, review_payload, reviewed_at) on public.meter_readings to anon;

create table if not exists public.change_log (
  id bigserial primary key,
  tbl text not null,
  row_id uuid,
  at timestamptz not null default now(),
  old jsonb,
  new jsonb
);
alter table public.change_log enable row level security;
revoke all on public.change_log from anon;

create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.change_log (tbl, row_id, old, new) values (tg_table_name, old.id, to_jsonb(old), to_jsonb(new));
  return new;
end $$;
revoke all on function public.log_change() from public, anon;

drop trigger if exists entries_log on public.entries;
create trigger entries_log after update on public.entries for each row execute function public.log_change();
drop trigger if exists meter_readings_log on public.meter_readings;
create trigger meter_readings_log after update on public.meter_readings for each row execute function public.log_change();
