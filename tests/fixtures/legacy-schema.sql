-- Minimal stand-in for the parts of the live Supabase schema the migration
-- touches. Mirrors what the app code reads/writes; NOT a copy of production.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create schema storage;
create table storage.objects (name text, bucket_id text, created_at timestamptz default now());

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  credits integer not null default 3,
  plan_name text default 'FREE'
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  razorpay_order_id text,
  amount numeric,
  currency text,
  credits_added integer,
  created_at timestamptz default now()
);
create table public.restorations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id),
  image_url text,
  created_at timestamptz default now()
);

grant usage on schema public, auth to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
