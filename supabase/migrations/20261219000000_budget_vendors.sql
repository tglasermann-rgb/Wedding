-- Budget & vendors: a budget per event, the vendors (or any expense) and what is paid to them.
-- It is its own tab ("budget") in the team permissions, and money is private: unlike other tabs,
-- only members who can see the Budget tab can read these rows. Helpers whose access was set tab
-- by tab before this tab existed get none until the hosts give it; owners keep full access and
-- members without per-tab access keep their role's default.
-- Additive only: new tables, and area_access gains one rule for the new tab.

create or replace function area_access(eid uuid, area text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when is_platform_admin() then 'edit'
    when m.role is null then 'none'
    when m.role = 'owner' then 'edit'
    when m.permissions ? area and m.permissions->>area in ('none','view','edit') then m.permissions->>area
    when m.permissions is not null and area = 'budget' then 'none'
    when m.role = 'editor' then 'edit'
    else 'view'
  end
  from (select 1) one
  left join event_members m on m.event_id = eid and m.user_id = auth.uid();
$$;

create table if not exists event_budgets (
  event_id uuid primary key references events(id) on delete cascade,
  total numeric(12,2) check (total is null or total >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  updated_at timestamptz not null default now()
);

create table if not exists vendors (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  category text not null default 'Other',
  name text not null,
  -- considering: getting quotes (cost is the estimate); booked: hired (cost is the agreed total).
  status text not null default 'considering' check (status in ('considering', 'booked', 'cancelled')),
  cost numeric(12,2) check (cost is null or cost >= 0),
  contact_name text,
  email text,
  phone text,
  website text,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists vendors_event on vendors(event_id, category);

create table if not exists vendor_payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  vendor_id uuid not null references vendors(id) on delete cascade,
  label text not null default 'Payment',
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  paid_on date,
  created_at timestamptz not null default now()
);
create index if not exists vendor_payments_vendor on vendor_payments(vendor_id);
create index if not exists vendor_payments_event on vendor_payments(event_id, due_date);

-- A payment belongs to a vendor of the same event.
create or replace function vendor_payment_same_event() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from vendors where id = new.vendor_id and event_id = new.event_id) then
    raise exception 'That vendor belongs to another event';
  end if;
  return new;
end $$;
drop trigger if exists vendor_payment_same_event on vendor_payments;
create trigger vendor_payment_same_event before insert or update on vendor_payments
  for each row execute function vendor_payment_same_event();

do $$
declare t text;
begin
  foreach t in array array['event_budgets', 'vendors', 'vendor_payments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "budget read" on %I', t);
    execute format('drop policy if exists "editors insert" on %I', t);
    execute format('drop policy if exists "editors update" on %I', t);
    execute format('drop policy if exists "editors delete" on %I', t);
    execute format('create policy "budget read" on %I for select using (area_access(event_id, %L) <> %L)', t, 'budget', 'none');
    execute format('create policy "editors insert" on %I for insert with check (can_edit_area(event_id, array[%L]))', t, 'budget');
    execute format('create policy "editors update" on %I for update using (can_edit_area(event_id, array[%L])) with check (can_edit_area(event_id, array[%L]))', t, 'budget', 'budget');
    execute format('create policy "editors delete" on %I for delete using (can_edit_area(event_id, array[%L]))', t, 'budget');
    execute format('drop trigger if exists audit on %I', t);
    execute format('create trigger audit after insert or update or delete on %I for each row execute function audit_row()', t);
  end loop;
end $$;
