-- ===========================================================================
-- HrishFin - Initial schema
-- Single-user (single household) personal finance application.
-- All money is stored in the smallest sensible unit as NUMERIC for precision.
-- ===========================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type asset_class as enum (
    'equity_in',      -- Indian listed stocks
    'equity_us',      -- US listed stocks
    'mutual_fund',    -- Indian / global mutual funds
    'etf',
    'fixed_deposit',
    'epf',
    'gold',
    'crypto',
    'bond',
    'cash',
    'real_estate',
    'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type account_type as enum (
    'bank', 'brokerage', 'demat', 'wallet', 'credit_card', 'cash', 'retirement', 'other'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type txn_type as enum (
    'income', 'expense', 'transfer', 'buy', 'sell', 'dividend', 'interest', 'fee'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type txn_source as enum ('manual', 'csv', 'bank_statement', 'credit_card', 'broker', 'api');
exception when duplicate_object then null; end $$;

do $$ begin
  create type category_kind as enum ('expense', 'income');
exception when duplicate_object then null; end $$;

do $$ begin
  create type goal_type as enum ('emergency', 'education', 'vehicle', 'retirement', 'custom');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Utility: updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- ---------------------------------------------------------------------------
-- Members (household members the assets are bifurcated across)
-- e.g. Hrisha, Shailesh, Preeti
-- ---------------------------------------------------------------------------
create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  relation text,
  color text default '#6366f1',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Financial accounts (banks, brokers, demat, wallets, credit cards)
-- ---------------------------------------------------------------------------
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type account_type not null default 'bank',
  institution text,
  member_id uuid references members(id) on delete set null,
  currency text not null default 'INR',
  account_number_mask text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Categories (expense / income classification)
-- ---------------------------------------------------------------------------
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind category_kind not null default 'expense',
  parent_id uuid references categories(id) on delete set null,
  color text,
  icon text,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (name, kind)
);

-- Auto-categorization rules: match against description/merchant
create table if not exists category_rules (
  id uuid primary key default gen_random_uuid(),
  pattern text not null,                -- case-insensitive substring or regex
  is_regex boolean not null default false,
  category_id uuid not null references categories(id) on delete cascade,
  priority int not null default 100,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Holdings (securities positions: stocks, MFs, ETFs, crypto, bonds)
-- ---------------------------------------------------------------------------
create table if not exists holdings (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id) on delete set null,
  account_id uuid references accounts(id) on delete set null,
  asset_class asset_class not null,
  symbol text not null,
  name text,
  exchange text,                        -- NSE, BSE, NASDAQ, NYSE, AMFI code, etc.
  currency text not null default 'INR',
  quantity numeric(20,6) not null default 0,
  avg_cost numeric(20,6) not null default 0,
  current_price numeric(20,6),
  sector text,
  last_priced_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists holdings_member_idx on holdings(member_id);
create index if not exists holdings_class_idx on holdings(asset_class);
create unique index if not exists holdings_unique_pos
  on holdings(member_id, account_id, asset_class, symbol);

drop trigger if exists trg_holdings_updated on holdings;
create trigger trg_holdings_updated before update on holdings
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Fixed deposits
-- ---------------------------------------------------------------------------
create table if not exists fixed_deposits (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id) on delete set null,
  bank text not null,
  principal numeric(20,2) not null,
  interest_rate numeric(6,3) not null,  -- annual %, e.g. 7.250
  start_date date not null,
  maturity_date date not null,
  compounding text not null default 'quarterly', -- monthly|quarterly|half_yearly|yearly|cumulative
  payout text not null default 'cumulative',     -- cumulative|monthly|quarterly
  currency text not null default 'INR',
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- EPF accounts
-- ---------------------------------------------------------------------------
create table if not exists epf_accounts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id) on delete set null,
  uan text,
  employer text,
  employee_balance numeric(20,2) not null default 0,
  employer_balance numeric(20,2) not null default 0,
  pension_balance numeric(20,2) not null default 0,
  interest_rate numeric(6,3) not null default 8.250,
  monthly_contribution numeric(20,2) not null default 0,
  as_of_date date not null default current_date,
  currency text not null default 'INR',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Gold holdings
-- ---------------------------------------------------------------------------
create table if not exists gold_holdings (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id) on delete set null,
  form text not null default 'physical',  -- physical|sgb|digital|etf
  grams numeric(12,4) not null,
  purity text default '24K',
  purchase_price numeric(20,2) not null,  -- total INR paid
  purchase_date date,
  current_price_per_gram numeric(12,2),
  currency text not null default 'INR',
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Transactions (cash flow + investment activity)
-- ---------------------------------------------------------------------------
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references accounts(id) on delete set null,
  member_id uuid references members(id) on delete set null,
  holding_id uuid references holdings(id) on delete set null,
  txn_date date not null,
  type txn_type not null,
  amount numeric(20,2) not null,        -- signed: expenses negative, income positive
  currency text not null default 'INR',
  category_id uuid references categories(id) on delete set null,
  description text,
  merchant text,
  counterparty text,
  quantity numeric(20,6),               -- for buy/sell
  price numeric(20,6),                  -- per-unit for buy/sell
  source txn_source not null default 'manual',
  external_id text,                     -- dedupe key from imports
  raw jsonb,
  created_at timestamptz not null default now()
);
create index if not exists txn_date_idx on transactions(txn_date desc);
create index if not exists txn_category_idx on transactions(category_id);
create index if not exists txn_account_idx on transactions(account_id);
create unique index if not exists txn_external_unique
  on transactions(account_id, external_id) where external_id is not null;

-- ---------------------------------------------------------------------------
-- Financial goals
-- ---------------------------------------------------------------------------
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type goal_type not null default 'custom',
  target_amount numeric(20,2) not null,
  current_amount numeric(20,2) not null default 0,
  target_date date,
  monthly_contribution numeric(20,2) not null default 0,
  expected_return numeric(6,3) not null default 10.000, -- annual %
  priority int not null default 1,
  currency text not null default 'INR',
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Net worth snapshots (historical performance)
-- ---------------------------------------------------------------------------
create table if not exists networth_snapshots (
  id uuid primary key default gen_random_uuid(),
  as_of_date date not null unique,
  total_assets numeric(20,2) not null default 0,
  total_liabilities numeric(20,2) not null default 0,
  net_worth numeric(20,2) not null default 0,
  breakdown jsonb not null default '{}'::jsonb, -- per asset_class / member
  created_at timestamptz not null default now()
);

-- Optional cache for security price history
create table if not exists price_history (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  as_of_date date not null,
  close numeric(20,6) not null,
  currency text not null default 'INR',
  unique (symbol, as_of_date)
);

-- ---------------------------------------------------------------------------
-- AI copilot conversations
-- ---------------------------------------------------------------------------
create table if not exists ai_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'New conversation',
  created_at timestamptz not null default now()
);

create table if not exists ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  context jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conv_idx on ai_messages(conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Convenience view: market value of every holding
-- ---------------------------------------------------------------------------
create or replace view v_holding_values as
select
  h.id,
  h.member_id,
  h.account_id,
  h.asset_class,
  h.symbol,
  h.name,
  h.sector,
  h.currency,
  h.quantity,
  h.avg_cost,
  h.current_price,
  (h.quantity * coalesce(h.current_price, h.avg_cost)) as market_value,
  (h.quantity * h.avg_cost) as invested_value,
  (h.quantity * (coalesce(h.current_price, h.avg_cost) - h.avg_cost)) as unrealized_pnl
from holdings h;
