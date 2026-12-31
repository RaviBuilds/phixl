-- ---------------------------------------------------------------------------
-- Secure credit + payment core.
--
-- WHAT THIS CHANGES
--   * profiles.credits stays the spendable balance, but it can now only be
--     changed by the SECURITY DEFINER functions below, which only the server
--     (service_role) may execute. Browser sessions lose write access.
--   * profiles.paid_credits is the subset of `credits` that was purchased. Free
--     credits are spent first; a job's watermark follows the credit it used.
--   * credit_ledger is an append-only audit trail. A unique idempotency_key
--     makes every grant / reserve / refund happen at most once.
--   * restoration_jobs records each AI run. A credit is RESERVED when a job
--     starts and either kept (succeeded) or refunded exactly once (failed or
--     stale), so a crash can never silently lose a customer's credit.
--   * credit_packages + payments make the 15 and 50 packs real. A purchase is
--     granted only if the captured amount and currency match the order we
--     created, and only once per order.
--
-- SAFE TO RE-RUN. Forward-only. Back up (or take a Supabase PITR point) before
-- running on production. The app code in this repo requires this migration.
-- ---------------------------------------------------------------------------

-- 1. Balance columns --------------------------------------------------------
-- New accounts start with 3 free (watermarked) restorations, which the
-- marketing pages promise. If your signup trigger already sets credits
-- explicitly, this default simply never applies.
alter table public.profiles alter column credits set default 3;
alter table public.profiles
  add column if not exists paid_credits integer not null default 0;

-- Existing paying customers: treat their purchased credits as paid, capped by
-- what they actually have left.
update public.profiles p
set paid_credits = least(
      greatest(p.credits, 0),
      coalesce((select sum(t.credits_added) from public.transactions t where t.user_id = p.id), 0)
    )
where p.paid_credits = 0
  and exists (select 1 from public.transactions t where t.user_id = p.id);

update public.profiles set credits = 0 where credits < 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_credits_nonneg') then
    alter table public.profiles add constraint profiles_credits_nonneg check (credits >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_paid_credits_range') then
    alter table public.profiles
      add constraint profiles_paid_credits_range check (paid_credits >= 0 and paid_credits <= credits);
  end if;
end $$;

-- 2. Catalogue --------------------------------------------------------------
create table if not exists public.credit_packages (
  id           text primary key,
  name         text    not null,
  credits      integer not null check (credits > 0),
  amount_minor integer not null check (amount_minor > 0),  -- cents for USD
  currency     text    not null default 'USD',
  active       boolean not null default true,
  sort_order   integer not null default 0
);

insert into public.credit_packages (id, name, credits, amount_minor, currency, sort_order)
values
  ('pack_15', '15 restorations', 15, 299, 'USD', 1),
  ('pack_50', '50 restorations', 50, 799, 'USD', 2)
on conflict (id) do update
  set name = excluded.name,
      credits = excluded.credits,
      amount_minor = excluded.amount_minor,
      currency = excluded.currency,
      sort_order = excluded.sort_order;

-- 3. Payments (one row per Razorpay order we create) ------------------------
create table if not exists public.payments (
  order_id     text primary key,                        -- Razorpay order id
  user_id      uuid    not null references auth.users (id) on delete cascade,
  package_id   text    not null references public.credit_packages (id),
  credits      integer not null check (credits > 0),    -- snapshot at order time
  amount_minor integer not null check (amount_minor > 0),
  currency     text    not null,
  status       text    not null default 'created' check (status in ('created', 'paid')),
  payment_id   text unique,                             -- Razorpay payment id
  created_at   timestamptz not null default now(),
  paid_at      timestamptz
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);

-- 4. Ledger -----------------------------------------------------------------
create table if not exists public.credit_ledger (
  id              bigint generated always as identity primary key,
  user_id         uuid    not null references auth.users (id) on delete cascade,
  delta           integer not null,
  kind            text    not null check (kind in ('free', 'paid')),
  reason          text    not null check (reason in
                    ('backfill', 'purchase', 'job_reserve', 'job_refund', 'adjustment')),
  job_id          uuid,
  order_id        text,
  idempotency_key text    not null unique,
  balance_after   integer not null,
  created_at      timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);

-- 5. Jobs -------------------------------------------------------------------
create table if not exists public.restoration_jobs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid    not null references auth.users (id) on delete cascade,
  status      text    not null default 'reserved' check (status in ('reserved', 'succeeded', 'failed')),
  credit_kind text    not null check (credit_kind in ('free', 'paid')),
  watermark   boolean not null,
  result_path text,
  error       text,
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists restoration_jobs_user_status_idx
  on public.restoration_jobs (user_id, status, created_at desc);

-- 6. Webhook replay table (kept for compatibility with the old handler) -----
create table if not exists public.processed_webhooks (
  id         text primary key,
  created_at timestamptz not null default now()
);

-- 7. Backfill the ledger so existing balances reconcile ---------------------
insert into public.credit_ledger (user_id, delta, kind, reason, idempotency_key, balance_after)
select p.id, p.credits, 'free', 'backfill', 'backfill:' || p.id::text, p.credits
from public.profiles p
where p.credits > 0
on conflict (idempotency_key) do nothing;

-- 8. Functions --------------------------------------------------------------

-- Refund one reserved job. Returns true only the first time.
create or replace function public.refund_job(p_job_id uuid, p_error text default null)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_job restoration_jobs%rowtype;
  v_balance integer;
begin
  select * into v_job from restoration_jobs where id = p_job_id for update;
  if not found or v_job.status <> 'reserved' then
    return false;
  end if;

  -- Lock order is always job -> profile, in every function, so no deadlocks.
  update profiles
     set credits = credits + 1,
         paid_credits = paid_credits + case when v_job.credit_kind = 'paid' then 1 else 0 end
   where id = v_job.user_id
  returning credits into v_balance;

  update restoration_jobs
     set status = 'failed', error = left(p_error, 500), finished_at = now()
   where id = p_job_id;

  insert into credit_ledger (user_id, delta, kind, reason, job_id, idempotency_key, balance_after)
  values (v_job.user_id, 1, v_job.credit_kind, 'job_refund', p_job_id, 'refund:' || p_job_id::text, v_balance)
  on conflict (idempotency_key) do nothing;

  return true;
end;
$$;

-- Refund every job still "reserved" past the cutoff (crashed / timed-out runs).
create or replace function public.sweep_stale_jobs(
  p_older interval default interval '15 minutes',
  p_user_id uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id from restoration_jobs
     where status = 'reserved'
       and created_at < now() - p_older
       and (p_user_id is null or user_id = p_user_id)
     order by created_at
     limit 500
  loop
    if refund_job(r.id, 'timed out') then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

-- Atomically spend one credit and open a job. Free credits go first.
create or replace function public.reserve_job(p_user_id uuid)
returns table (job_id uuid, credit_kind text, watermark boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_credits integer;
  v_paid integer;
  v_kind text;
  v_job uuid;
  v_open integer;
begin
  -- Give back credits from this user's own abandoned runs before deciding.
  perform sweep_stale_jobs(interval '15 minutes', p_user_id);

  select count(*) into v_open
    from restoration_jobs where user_id = p_user_id and status = 'reserved';
  if v_open >= 3 then
    raise exception 'too_many_jobs' using errcode = 'P0001';
  end if;

  select credits, paid_credits into v_credits, v_paid
    from profiles where id = p_user_id for update;
  if not found or v_credits <= 0 then
    raise exception 'insufficient_credits' using errcode = 'P0001';
  end if;

  v_kind := case when (v_credits - v_paid) > 0 then 'free' else 'paid' end;

  update profiles
     set credits = credits - 1,
         paid_credits = paid_credits - case when v_kind = 'paid' then 1 else 0 end
   where id = p_user_id;

  insert into restoration_jobs (user_id, credit_kind, watermark)
  values (p_user_id, v_kind, v_kind = 'free')
  returning id into v_job;

  insert into credit_ledger (user_id, delta, kind, reason, job_id, idempotency_key, balance_after)
  values (p_user_id, -1, v_kind, 'job_reserve', v_job, 'reserve:' || v_job::text, v_credits - 1);

  return query select v_job, v_kind, (v_kind = 'free');
end;
$$;

-- Mark a reserved job as done; the credit stays spent. Idempotent.
create or replace function public.settle_job(p_job_id uuid, p_user_id uuid, p_result_path text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  update restoration_jobs
     set status = 'succeeded', result_path = p_result_path, finished_at = now()
   where id = p_job_id and user_id = p_user_id and status = 'reserved';
  get diagnostics n = row_count;
  return n = 1;
end;
$$;

-- Register an order we are about to hand to Razorpay checkout.
create or replace function public.create_payment_order(
  p_order_id text, p_user_id uuid, p_package_id text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  pk credit_packages%rowtype;
begin
  select * into pk from credit_packages where id = p_package_id and active;
  if not found then
    raise exception 'unknown_package' using errcode = 'P0001';
  end if;
  insert into payments (order_id, user_id, package_id, credits, amount_minor, currency)
  values (p_order_id, p_user_id, pk.id, pk.credits, pk.amount_minor, pk.currency);
end;
$$;

-- Grant the credits for a captured payment. Safe to call any number of times,
-- from the webhook and from the post-checkout verify path, in any order.
-- Returns: granted | duplicate | unknown_order | mismatch
create or replace function public.grant_purchase(
  p_order_id text, p_payment_id text, p_amount_minor integer, p_currency text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pay payments%rowtype;
  v_balance integer;
begin
  select * into v_pay from payments where order_id = p_order_id for update;
  if not found then
    return 'unknown_order';
  end if;
  if v_pay.status = 'paid' then
    return 'duplicate';
  end if;
  if v_pay.amount_minor <> p_amount_minor or upper(v_pay.currency) <> upper(p_currency) then
    return 'mismatch';
  end if;

  update profiles
     set credits = credits + v_pay.credits,
         paid_credits = paid_credits + v_pay.credits
   where id = v_pay.user_id
  returning credits into v_balance;
  if not found then
    raise exception 'profile_missing' using errcode = 'P0001';
  end if;

  update payments
     set status = 'paid', payment_id = p_payment_id, paid_at = now()
   where order_id = p_order_id;

  insert into credit_ledger (user_id, delta, kind, reason, order_id, idempotency_key, balance_after)
  values (v_pay.user_id, v_pay.credits, 'paid', 'purchase', p_order_id,
          'purchase:' || p_order_id, v_balance);

  -- Keep the legacy receipts list (profile page / invoice PDF) working.
  insert into transactions (user_id, razorpay_order_id, amount, currency, credits_added)
  values (v_pay.user_id, p_order_id, v_pay.amount_minor / 100.0, v_pay.currency, v_pay.credits);

  return 'granted';
end;
$$;

-- Originals uploaded for a run but never processed (user closed the tab).
create or replace function public.stale_original_uploads(p_older interval default interval '24 hours')
returns table (name text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return query
    select o.name::text
      from storage.objects o
     where o.bucket_id = 'restoration_images'
       and o.created_at < now() - p_older
     limit 500;
end;
$$;

-- 9. Lock everything down ---------------------------------------------------
revoke all on function public.refund_job(uuid, text)                 from public, anon, authenticated;
revoke all on function public.sweep_stale_jobs(interval, uuid)       from public, anon, authenticated;
revoke all on function public.reserve_job(uuid)                      from public, anon, authenticated;
revoke all on function public.settle_job(uuid, uuid, text)           from public, anon, authenticated;
revoke all on function public.create_payment_order(text, uuid, text) from public, anon, authenticated;
revoke all on function public.grant_purchase(text, text, integer, text) from public, anon, authenticated;
revoke all on function public.stale_original_uploads(interval)       from public, anon, authenticated;

grant execute on function public.refund_job(uuid, text)                 to service_role;
grant execute on function public.sweep_stale_jobs(interval, uuid)       to service_role;
grant execute on function public.reserve_job(uuid)                      to service_role;
grant execute on function public.settle_job(uuid, uuid, text)           to service_role;
grant execute on function public.create_payment_order(text, uuid, text) to service_role;
grant execute on function public.grant_purchase(text, text, integer, text) to service_role;
grant execute on function public.stale_original_uploads(interval)       to service_role;

-- Browser sessions may READ their own rows, never write money tables.
revoke insert, update, delete, truncate on public.profiles     from anon, authenticated;
revoke insert, update, delete, truncate on public.transactions from anon, authenticated;

alter table public.credit_packages   enable row level security;
alter table public.payments          enable row level security;
alter table public.credit_ledger     enable row level security;
alter table public.restoration_jobs  enable row level security;
alter table public.processed_webhooks enable row level security;

revoke all on public.credit_packages, public.payments, public.credit_ledger,
              public.restoration_jobs, public.processed_webhooks from anon, authenticated;
grant select on public.credit_packages to anon, authenticated;
grant select on public.payments, public.credit_ledger, public.restoration_jobs to authenticated;

drop policy if exists "packages are public" on public.credit_packages;
create policy "packages are public" on public.credit_packages
  for select using (active);

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own ledger" on public.credit_ledger;
create policy "own ledger" on public.credit_ledger
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own jobs" on public.restoration_jobs;
create policy "own jobs" on public.restoration_jobs
  for select to authenticated using (user_id = auth.uid());
