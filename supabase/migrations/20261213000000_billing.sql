-- Self-serve billing: a monthly Stripe subscription per event.
-- Written only by the server (service role) from Stripe webhooks; members can read their own.
create table if not exists event_billing (
  event_id uuid primary key references events(id) on delete cascade,
  plan text not null,
  stripe_customer_id text not null,
  stripe_subscription_id text unique,
  stripe_checkout_session_id text unique,
  status text not null,                 -- Stripe subscription status: active, past_due, canceled...
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz,
  cancel_at timestamptz,                -- when the subscription ends (a week after the event)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists event_billing_customer on event_billing (stripe_customer_id);

alter table event_billing enable row level security;
drop policy if exists "members read billing" on event_billing;
create policy "members read billing" on event_billing for select using (is_event_member(event_id));
drop policy if exists "admins manage billing" on event_billing;
create policy "admins manage billing" on event_billing for all using (is_platform_admin()) with check (is_platform_admin());

-- Editors may update their event's details, but what was paid for (status and limits)
-- only changes through the server or a platform admin. Without this, anyone with edit
-- access could activate an event or raise its limits by calling the API directly.
create or replace function protect_paid_event_fields() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not is_platform_admin()
     and (new.status is distinct from old.status or new.limits is distinct from old.limits) then
    raise exception 'Only Celebrate can change an event''s status or plan limits' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists events_protect_paid_fields on events;
create trigger events_protect_paid_fields before update on events for each row execute function protect_paid_event_fields();
