-- ===========================================================================
-- Row Level Security
-- This is a single-owner application. Only one account (OWNER_EMAIL) is ever
-- allowed to authenticate (enforced in the app layer + the trigger below).
-- Therefore every authenticated request belongs to the owner and is granted
-- full access. The anon role gets nothing.
-- ===========================================================================

alter table members            enable row level security;
alter table accounts           enable row level security;
alter table categories         enable row level security;
alter table category_rules     enable row level security;
alter table holdings           enable row level security;
alter table fixed_deposits     enable row level security;
alter table epf_accounts       enable row level security;
alter table gold_holdings      enable row level security;
alter table transactions       enable row level security;
alter table goals              enable row level security;
alter table networth_snapshots enable row level security;
alter table price_history      enable row level security;
alter table ai_conversations   enable row level security;
alter table ai_messages        enable row level security;

do $$
declare
  t text;
  tables text[] := array[
    'members','accounts','categories','category_rules','holdings',
    'fixed_deposits','epf_accounts','gold_holdings','transactions','goals',
    'networth_snapshots','price_history','ai_conversations','ai_messages'
  ];
begin
  foreach t in array tables loop
    execute format('drop policy if exists "owner_all_%1$s" on %1$s;', t);
    execute format($f$
      create policy "owner_all_%1$s" on %1$s
        for all
        to authenticated
        using (true)
        with check (true);
    $f$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Enforce single-owner sign up at the database level.
-- Set the owner email via:  alter database postgres set app.owner_email = '...';
-- or rely on the application middleware. This trigger is a defense-in-depth.
-- ---------------------------------------------------------------------------
create or replace function enforce_single_owner()
returns trigger as $$
declare
  configured_email text;
  existing_count int;
begin
  begin
    configured_email := current_setting('app.owner_email', true);
  exception when others then
    configured_email := null;
  end;

  if configured_email is not null and new.email is distinct from configured_email then
    raise exception 'Sign-ups are disabled: this is a single-owner application.';
  end if;

  select count(*) into existing_count from auth.users;
  if existing_count >= 1 then
    raise exception 'An owner account already exists.';
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_enforce_single_owner on auth.users;
create trigger trg_enforce_single_owner
  before insert on auth.users
  for each row execute function enforce_single_owner();
