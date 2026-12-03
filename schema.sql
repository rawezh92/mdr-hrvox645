-- Service Times: normalised data model (PostgreSQL / Supabase ready).
-- The static site stores these same tables inside the encrypted data.enc.json.
-- If you later move to a shared live database, create these tables and load the same data.

create table buildings (code text primary key, name text, service_start date);           -- B, C (villas later)
create table fee_table (last_digit char(1) primary key, size_m2 int, monthly_fee int);    -- 5,9=64m² 51,200 ...
create table fee_discounts (month date primary key, discount numeric(4,3));               -- 2026-08 0.25, 09 0.50, 10 0.25
create table electricity_tariff (tier int primary key, kwh_up_to int, price_per_kwh int); -- 400-kWh steps 72/108/175/265/350

create table units (
  id text primary key,                 -- B1004
  building text references buildings(code),
  floor int, size_m2 int, monthly_fee int,
  sold_status text,                    -- from sales list: Yes / No / VIP / Admin floor (sold is NOT lived in)
  inhabited text,                      -- Yes / Likely / No sign
  inhabited_evidence text,
  handover_date date, fee_start date, notes text
);
create table residents (
  id bigserial primary key, unit_id text references units(id),
  name text, phone text, owner_or_tenant text, single boolean, nationality text,
  active_from date, active_to date
);
create table transactions (            -- the daily cash book: source of truth for money
  id bigserial primary key, date date, book_month date, source_sheet text, source_row int,
  receipt_no text, description text, note text,
  category text, direction text check (direction in ('In','Out')),
  amount_in int default 0, amount_out int default 0,
  unit_id text references units(id), payment_method text,
  flags text, entered_by uuid, entered_at timestamptz default now()
);
create table transaction_months (      -- which service/electricity months a payment covers
  transaction_id bigint references transactions(id) on delete cascade, month date,
  primary key (transaction_id, month)
);
create table meter_readings (
  id bigserial primary key, unit_id text references units(id), month date,
  previous_reading numeric, current_reading numeric, kwh numeric, bill int,
  billable boolean, flags text
);
create table car_stickers (id bigserial primary key, unit_id text references units(id), code text, plate text, owner text, car text, issued date, flags text);

-- Derived (never typed by hand): what each apartment owes.
create view service_months_due as
select u.id unit_id, m::date month,
       round(u.monthly_fee * (1 - coalesce(d.discount, 0))) amount_due,
       exists (select 1 from transaction_months tm join transactions t on t.id = tm.transaction_id
               where t.unit_id = u.id and t.category = 'Service fee' and tm.month = m::date) paid
from units u join buildings b on b.code = u.building
cross join generate_series(greatest(b.service_start, date_trunc('month', u.fee_start)), date_trunc('month', now()), interval '1 month') m
left join fee_discounts d on d.month = m::date
where u.inhabited in ('Yes','Likely') and u.sold_status not ilike '%VIP%';
