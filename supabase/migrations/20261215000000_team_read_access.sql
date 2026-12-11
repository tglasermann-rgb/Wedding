-- Reads follow the same per-area access as writes (see 20261214000000_team_permissions).
-- Before this, every member could read every table of their event, so a check-in-only helper
-- could pull guest emails and phones, messages or billing through the API.
-- A table is readable when the member can at least view one of the areas (dashboard tabs) that show it.
-- Owners, members without per-area permissions (role defaults) and platform admins are unaffected.

create or replace function can_view_area(eid uuid, areas text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from unnest(areas) a where area_access(eid, a) <> 'none');
$$;

do $$
declare r record;
begin
  for r in select * from (values
    -- Guest data shows on the guest list, seating, messages (audiences) and check-in.
    ('guests', array['guests','seating','messages','checkin']),
    ('households', array['guests','seating','messages','checkin']),
    ('rsvp_responses', array['guests','seating','messages','checkin']),
    ('rsvp_answers', array['guests']),
    -- Seating: the guest list shows who is seated, check-in shows each guest's table.
    ('seat_assignments', array['seating','guests','checkin']),
    ('seating_tables', array['seating','guests','checkin']),
    ('seating_constraints', array['seating','guests']),
    ('venue_layouts', array['seating']),
    ('layout_items', array['seating']),
    -- Messages: the guest list shows what each guest was sent.
    ('messages', array['messages','guests']),
    ('message_events', array['messages']),
    ('message_templates', array['messages']),
    ('campaigns', array['messages']),
    ('automations', array['messages']),
    ('timeline_items', array['timeline']),
    ('tasks', array['tasks']),
    ('photos', array['photos']),
    ('event_sites', array['website','invitation'])
  ) as t(tbl, areas)
  loop
    execute format('drop policy if exists "members read" on %I', r.tbl);
    execute format('create policy "members read" on %I for select using (can_view_area(event_id, %L))', r.tbl, r.areas);
  end loop;
end $$;

-- Billing belongs to event settings.
drop policy if exists "members read billing" on event_billing;
create policy "members read billing" on event_billing for select using (can_view_area(event_id, array['settings']));

-- The team: everyone sees their own membership; the full list is for members with settings access.
drop policy if exists "members read" on event_members;
create policy "members read" on event_members for select
  using (user_id = auth.uid() or can_view_area(event_id, array['settings']));

-- events, event_sessions and rsvp_questions stay readable by every member: they hold the event's
-- name, date, venues and RSVP form, which the dashboard header, home and timeline need.
