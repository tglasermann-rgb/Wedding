-- Seating and check-in per event (Shabbat dinner, welcome party, the wedding…).
-- Additive only: existing floor plans keep session_id null (the main plan) with all their tables and seats,
-- and the existing check-ins in guests.checked_in_at are left exactly as they are.

-- A floor plan can belong to one event of the celebration; null is the main plan.
alter table venue_layouts add column if not exists session_id uuid references event_sessions (id) on delete set null;
create index if not exists venue_layouts_session on venue_layouts (session_id) where session_id is not null;

create or replace function venue_layouts_session_check() returns trigger language plpgsql as $$
begin
  if new.session_id is not null and not exists (select 1 from event_sessions where id = new.session_id and event_id = new.event_id) then
    raise exception 'the floor plan''s event must belong to the same celebration';
  end if;
  return new;
end $$;
drop trigger if exists venue_layouts_session_check on venue_layouts;
create trigger venue_layouts_session_check before insert or update of session_id, event_id on venue_layouts
  for each row execute function venue_layouts_session_check();

-- Arrivals per event. The general check-in stays in guests.checked_in_at.
create table if not exists session_checkins (
  session_id uuid not null references event_sessions (id) on delete cascade,
  guest_id uuid not null references guests (id) on delete cascade,
  event_id uuid not null references events (id) on delete cascade,
  checked_in_at timestamptz not null default now(),
  primary key (session_id, guest_id)
);
create index if not exists session_checkins_event on session_checkins (event_id, checked_in_at desc);
create index if not exists session_checkins_guest on session_checkins (guest_id);

alter table session_checkins enable row level security;
create policy "members read" on session_checkins for select using (is_event_member(event_id));
create policy "editors insert" on session_checkins for insert with check (can_edit_area(event_id, array['guests','checkin']));
create policy "editors update" on session_checkins for update using (can_edit_area(event_id, array['guests','checkin'])) with check (can_edit_area(event_id, array['guests','checkin']));
create policy "editors delete" on session_checkins for delete using (can_edit_area(event_id, array['guests','checkin']));

create or replace function session_checkins_check() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from event_sessions s join guests g on g.event_id = s.event_id
                 where s.id = new.session_id and g.id = new.guest_id and s.event_id = new.event_id) then
    raise exception 'session and guest must belong to the same event';
  end if;
  return new;
end $$;
create trigger session_checkins_check before insert or update on session_checkins for each row execute function session_checkins_check();

-- The dashboard's live feed hears arrivals as they happen (RLS still applies).
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'session_checkins') then
    alter publication supabase_realtime add table session_checkins;
  end if;
end $$;

-- Keep the who-changed-what log complete when that log exists.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'audit_row') then
    create trigger audit after insert or update or delete on session_checkins for each row execute function audit_row();
  end if;
end $$;
