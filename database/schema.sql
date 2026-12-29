-- =====================================================================
-- SRI ROSHITH TRANSPORT — PostgreSQL / Supabase production schema
-- Run this in Supabase: Project -> SQL Editor -> New query -> Run.
-- The bundled app runs on Express + SQLite by default (server/db.js mirrors
-- these tables 1:1). To go live on Supabase: create the project, run this
-- file, set SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY,
-- and point the API layer at Supabase (PostgREST or a Node driver).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- profiles (extends auth.users) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text unique not null,
  phone text default '',
  role text not null default 'customer' check (role in ('admin','driver','customer')),
  ref_id bigint,                       -- drivers.id or customers.id depending on role
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.vehicles (
  id bigint generated always as identity primary key,
  reg_no text unique not null,
  name text not null,
  type text not null default 'Lorry',
  model text default '', capacity text default '', fuel_type text not null default 'Diesel',
  insurance_expiry date, fc_expiry date, permit_expiry date,
  status text not null default 'Available' check (status in ('Available','On Trip','Maintenance','Inactive')),
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.drivers (
  id bigint generated always as identity primary key,
  name text not null, phone text not null, address text default '',
  licence_no text default '', licence_expiry date,
  vehicle_id bigint references public.vehicles(id) on delete set null,
  status text not null default 'Available' check (status in ('Available','On Trip','On Leave','Inactive')),
  emergency_contact text default '',
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (licence_no) where licence_no <> ''
);

create table if not exists public.customers (
  id bigint generated always as identity primary key,
  name text not null, company text default '', phone text not null, email text default '',
  address text default '', gstin text default '',
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id text primary key,                 -- SRT-YYYY-####
  date date not null,
  customer_id bigint references public.customers(id) on delete set null,
  customer_name text not null default '', customer_phone text not null default '',
  pickup text not null default '', delivery text not null default '',
  goods_desc text default '', goods_weight text default '', vehicle_type text default 'Lorry',
  vehicle_id bigint references public.vehicles(id) on delete set null,
  driver_id bigint references public.drivers(id) on delete set null,
  transport_charge numeric(14,2) not null default 0,
  advance_amount numeric(14,2) not null default 0,
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Vehicle Assigned','In Transit','Delivered','Cancelled')),
  source text not null default 'Admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trips (
  id text primary key,                 -- TRP-YYYY-####
  booking_id text unique references public.bookings(id) on delete cascade,
  vehicle_id bigint references public.vehicles(id) on delete set null,
  driver_id bigint references public.drivers(id) on delete set null,
  pickup text default '', destination text default '',
  start_at timestamptz, expected_delivery date, actual_delivery date,
  start_km numeric, end_km numeric,
  status text not null default 'Scheduled'
    check (status in ('Scheduled','Picked Up','In Transit','Delivered','Cancelled')),
  driver_lat double precision, driver_lng double precision, driver_loc_at timestamptz,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id bigint generated always as identity primary key,
  booking_id text references public.bookings(id) on delete set null,
  customer_id bigint references public.customers(id) on delete set null,
  amount numeric(14,2) not null check (amount > 0),
  mode text not null default 'Cash' check (mode in ('Cash','UPI','Bank','Card')),
  type text not null default 'Advance' check (type in ('Advance','Balance','Other Income')),
  date date not null, notes text default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id bigint generated always as identity primary key,
  trip_id text references public.trips(id) on delete set null,
  vehicle_id bigint references public.vehicles(id) on delete set null,
  category text not null default 'Other'
    check (category in ('Diesel','Driver Allowance','Toll Charges','Food Expenses','Vehicle Maintenance','Repair Charges','Other Expenses')),
  amount numeric(14,2) not null check (amount > 0),
  date date not null, notes text default '',
  entered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id bigint generated always as identity primary key,
  invoice_no text unique not null,     -- INV-YYYY-####
  date date not null,
  booking_id text references public.bookings(id) on delete set null,
  customer_id bigint references public.customers(id) on delete set null,
  transport_charge numeric(14,2) not null default 0,
  additional_charges numeric(14,2) not null default 0,
  gst_percent numeric(5,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance (
  id bigint generated always as identity primary key,
  vehicle_id bigint not null references public.vehicles(id) on delete cascade,
  service_date date, next_service_date date,
  type text not null default 'Service', details text default '',
  cost numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  title text not null, message text not null, type text not null default 'info',
  ref_id text default '', for_role text not null default 'admin',
  user_id uuid references public.profiles(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key, value text default ''
);

create index if not exists idx_bookings_customer on public.bookings(customer_id);
create index if not exists idx_bookings_status on public.bookings(status);
create index if not exists idx_trips_driver on public.trips(driver_id);
create index if not exists idx_payments_booking on public.payments(booking_id);
create index if not exists idx_expenses_date on public.expenses(date);

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.drivers enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.trips enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.invoices enable row level security;
alter table public.maintenance enable row level security;
alter table public.notifications enable row level security;
alter table public.settings enable row level security;

-- helper: current user's role / ref
create or replace function public.my_role() returns text
language sql stable as $$ select role from public.profiles where id = auth.uid() $$;
create or replace function public.my_ref() returns bigint
language sql stable as $$ select ref_id from public.profiles where id = auth.uid() $$;

-- profiles: admin all; users see themselves
create policy "profiles admin all" on public.profiles for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "profiles self read" on public.profiles for select using (id = auth.uid());

-- vehicles: admin write; driver reads own assigned vehicle; authenticated read for showcase
create policy "vehicles admin write" on public.vehicles for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "vehicles driver own" on public.vehicles for select using (
  public.my_role()='driver' and id in (select vehicle_id from public.drivers where id = public.my_ref()));
create policy "vehicles public showcase" on public.vehicles for select using (true);

-- drivers: admin only, driver reads own row
create policy "drivers admin" on public.drivers for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "drivers self" on public.drivers for select using (id = public.my_ref());

-- customers: admin all; customer own
create policy "customers admin" on public.customers for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "customers self" on public.customers for select using (id = public.my_ref());

-- bookings: admin all; driver own assigned; customer own + create own requests
create policy "bookings admin" on public.bookings for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "bookings driver own" on public.bookings for select using (driver_id = public.my_ref());
create policy "bookings customer own" on public.bookings for select using (customer_id = public.my_ref());
create policy "bookings customer create" on public.bookings for insert
  with check (public.my_role()='customer' and customer_id = public.my_ref() and status='Pending' and transport_charge=0);

-- trips: admin all; driver own (and update own status/km); customer own via booking
create policy "trips admin" on public.trips for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "trips driver own" on public.trips for select using (driver_id = public.my_ref());
create policy "trips driver update" on public.trips for update using (driver_id = public.my_ref()) with check (driver_id = public.my_ref());
create policy "trips customer own" on public.trips for select using (
  booking_id in (select id from public.bookings where customer_id = public.my_ref()));

-- payments: admin all; customer own read. Drivers never see finance data.
create policy "payments admin" on public.payments for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "payments customer own" on public.payments for select using (customer_id = public.my_ref());

-- expenses: admin all; driver reads/adds own-trip expenses
create policy "expenses admin" on public.expenses for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "expenses driver own" on public.expenses for select using (
  trip_id in (select id from public.trips where driver_id = public.my_ref()));
create policy "expenses driver insert" on public.expenses for insert with check (
  public.my_role()='driver' and trip_id in (select id from public.trips where driver_id = public.my_ref()));

-- invoices: admin all; customer own read
create policy "invoices admin" on public.invoices for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "invoices customer own" on public.invoices for select using (customer_id = public.my_ref());

-- maintenance: admin write; driver reads own vehicle
create policy "maintenance admin" on public.maintenance for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "maintenance driver own" on public.maintenance for select using (
  vehicle_id in (select vehicle_id from public.drivers where id = public.my_ref()));

-- notifications: admin all; users see theirs
create policy "notifications admin" on public.notifications for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "notifications own" on public.notifications for select using (user_id = auth.uid() or for_role = public.my_role());
create policy "notifications own update" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- settings: admin all; public company keys readable by all
create policy "settings admin" on public.settings for all using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "settings public read" on public.settings for select using (key in ('company_name','tagline','phone','email','whatsapp','address','gstin'));

-- Notes:
-- 1) Never expose the service_role key to the browser. Use anon key + RLS above.
-- 2) Create the first admin: sign up via Supabase Auth, then
--    update public.profiles set role='admin' where email='you@company.in';
