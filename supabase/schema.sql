-- PQ Journal database schema.
-- Run once in the Supabase SQL editor (Project > SQL Editor > New query).
-- Safe to run again: every statement is idempotent.

-- Trades -------------------------------------------------------------------
create table if not exists trades (
  id             uuid primary key default gen_random_uuid(),
  user_id        text not null default 'default',
  trade_date     date not null,
  account        text not null,             -- account id from Settings > Accounts
  asset          text not null,
  trade_num      int,
  trade_type     text not null,             -- 'scalp' | 'swing'
  direction      text not null,             -- 'long' | 'short'
  result         text not null,             -- 'win' | 'loss' | 'be'
  followed_rules boolean default true,
  risk_usd       numeric not null,
  pnl_usd        numeric not null,
  notes          text,
  position_open  boolean default false,     -- partial close, rest still running
  close_pct      numeric,                   -- % of the position closed
  -- Optional detail. None of these change P&L.
  setup          text,
  demons         text[],
  entry_price    numeric,
  stop_price     numeric,
  exit_price     numeric,
  chart_url      text,
  emotion        text,
  fees_usd       numeric,
  created_at     timestamptz default now(),
  updated_at     timestamptz default now()
);

create index if not exists trades_user_date on trades (user_id, trade_date desc);

-- Settings (accounts, payouts, demons, prop firms) -------------------------
create table if not exists user_settings (
  user_id    text not null,
  key        text not null,
  value      jsonb,
  updated_at timestamptz default now(),
  primary key (user_id, key)
);

-- Access -------------------------------------------------------------------
-- The browser never talks to Supabase directly. Only the server-side API
-- routes use the anon key, and they require the journal password first.
-- Newer Supabase projects no longer expose new tables automatically, so grant
-- the Data API role explicitly. Harmless where the grant already exists.
grant select, insert, update, delete on table trades, user_settings to anon;

alter table trades enable row level security;
alter table user_settings enable row level security;

do $$ begin
  create policy "server_api_all" on trades for all using (true) with check (true);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "server_api_all" on user_settings for all using (true) with check (true);
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
