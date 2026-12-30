-- ---------------------------------------------------------------------------
-- Anonymous free restoration: quota ledger + job state.
--
-- Run this in the Supabase SQL editor (or via the CLI) BEFORE enabling the
-- feature in production. Without these tables the API fails CLOSED: visitors
-- see "temporarily unavailable" and no AI compute is spent.
--
-- Both tables are written exclusively by the server using the service-role key,
-- so RLS is enabled with NO policies — anon/authenticated clients cannot read
-- or write them at all.
-- ---------------------------------------------------------------------------

-- Quota ledger. One row per consumed (reserved) free restoration.
-- The row is deleted again if our pipeline fails, so a visitor is never charged
-- their free run for our own error.
create table if not exists public.anonymous_usage (
  job_id      text primary key,
  anon_id     text        not null,
  ip_hash     text        not null,
  created_at  timestamptz not null default now()
);

-- Rolling-window lookups by either quota key.
create index if not exists anonymous_usage_anon_id_created_at_idx
  on public.anonymous_usage (anon_id, created_at desc);
create index if not exists anonymous_usage_ip_hash_created_at_idx
  on public.anonymous_usage (ip_hash, created_at desc);
-- Global rolling-window budget: total anonymous generations across ALL
-- identities in the last hour/day (lib/anon/authorize checkGlobalBudget).
create index if not exists anonymous_usage_created_at_idx
  on public.anonymous_usage (created_at desc);

-- Job state. The primary key is derived from (anon session, client request id),
-- which is what makes submission idempotent: a double-click, a retried fetch or
-- a resubmitted form collides on the primary key instead of starting a second
-- generation.
create table if not exists public.anonymous_jobs (
  id          text primary key,
  anon_id     text        not null,
  ip_hash     text        not null,
  status      text        not null default 'processing'
                check (status in ('processing', 'succeeded', 'failed')),
  result_url  text,
  error_code  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- "Is a generation already running for this visitor?" lookup.
create index if not exists anonymous_jobs_anon_id_status_idx
  on public.anonymous_jobs (anon_id, status, created_at desc);

alter table public.anonymous_usage enable row level security;
alter table public.anonymous_jobs  enable row level security;

-- ---------------------------------------------------------------------------
-- Retention. Neither table is needed beyond the rolling quota window; this
-- keeps them small and minimises how long any identifier is retained.
-- Schedule with pg_cron if available, or run manually / from a cron job:
--
--   delete from public.anonymous_usage where created_at < now() - interval '7 days';
--   delete from public.anonymous_jobs  where created_at < now() - interval '7 days';
-- ---------------------------------------------------------------------------
