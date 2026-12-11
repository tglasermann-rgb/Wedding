-- Per-area access for event team members.
-- Owners (the hosts) can do everything and manage the team. Other members get, per area
-- (dashboard tab), none / view / edit in event_members.permissions. Members without
-- permissions keep their role's default (editor: edit everything, viewer: view everything).
-- Writes are checked per area here; reads stay open to every member because several tabs
-- (home, seating, messages, check-in) show the same guest data. The app hides tabs a member
-- can't see.

alter table event_members add column if not exists permissions jsonb;
alter table event_invites add column if not exists permissions jsonb;

create or replace function area_access(eid uuid, area text) returns text
language sql stable security definer set search_path = public as $$
  select case
    when is_platform_admin() then 'edit'
    when m.role is null then 'none'
    when m.role = 'owner' then 'edit'
    when m.permissions ? area and m.permissions->>area in ('none','view','edit') then m.permissions->>area
    when m.role = 'editor' then 'edit'
    else 'view'
  end
  from (select 1) one
  left join event_members m on m.event_id = eid and m.user_id = auth.uid();
$$;

create or replace function can_edit_area(eid uuid, areas text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from unnest(areas) a where area_access(eid, a) = 'edit');
$$;

create or replace function is_event_owner(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_platform_admin() or exists (
    select 1 from event_members where event_id = eid and user_id = auth.uid() and role = 'owner');
$$;

-- Editing anything still counts as "can edit the event" for older checks.
create or replace function can_edit_event(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select can_edit_area(eid, array['guests','seating','timeline','tasks','messages','invitation','website','photos','checkin','settings']);
$$;

-- Each table's writes belong to the area (tab) that edits it.
do $$
declare r record;
begin
  for r in select * from (values
    ('households', array['guests']),
    ('rsvp_responses', array['guests']),
    ('rsvp_answers', array['guests']),
    ('rsvp_questions', array['settings']),
    ('event_sessions', array['settings']),
    ('event_sites', array['website','invitation']),
    ('message_templates', array['messages']),
    ('campaigns', array['messages']),
    ('automations', array['messages']),
    ('messages', array['messages']),
    ('message_events', array['messages']),
    ('venue_layouts', array['seating']),
    ('seating_tables', array['seating']),
    ('seat_assignments', array['seating']),
    ('seating_constraints', array['seating']),
    ('layout_items', array['seating']),
    ('timeline_items', array['timeline']),
    ('tasks', array['tasks'])
  ) as t(tbl, areas)
  loop
    execute format('drop policy if exists "editors insert" on %I', r.tbl);
    execute format('drop policy if exists "editors update" on %I', r.tbl);
    execute format('drop policy if exists "editors delete" on %I', r.tbl);
    execute format('create policy "editors insert" on %I for insert with check (can_edit_area(event_id, %L))', r.tbl, r.areas);
    execute format('create policy "editors update" on %I for update using (can_edit_area(event_id, %L)) with check (can_edit_area(event_id, %L))', r.tbl, r.areas, r.areas);
    execute format('create policy "editors delete" on %I for delete using (can_edit_area(event_id, %L))', r.tbl, r.areas);
  end loop;
end $$;

-- Guests: the guest list edits them; check-in only marks arrivals (an update).
drop policy if exists "editors insert" on guests;
drop policy if exists "editors update" on guests;
drop policy if exists "editors delete" on guests;
create policy "editors insert" on guests for insert with check (can_edit_area(event_id, array['guests']));
create policy "editors update" on guests for update using (can_edit_area(event_id, array['guests','checkin'])) with check (can_edit_area(event_id, array['guests','checkin']));
create policy "editors delete" on guests for delete using (can_edit_area(event_id, array['guests']));

drop policy if exists "editors update" on photos;
drop policy if exists "editors delete" on photos;
create policy "editors update" on photos for update using (can_edit_area(event_id, array['photos'])) with check (can_edit_area(event_id, array['photos']));
create policy "editors delete" on photos for delete using (can_edit_area(event_id, array['photos']));

-- Events: settings edits the details; the guest list sets the final head count, photos turns the album on/off.
drop policy if exists "editors update" on events;
create policy "editors update" on events for update using (can_edit_area(id, array['settings','guests','photos']));

create or replace function protect_paid_event_fields() returns trigger language plpgsql as $$
begin
  if auth.uid() is null or is_platform_admin() then return new; end if;
  if new.status is distinct from old.status or new.limits is distinct from old.limits then
    raise exception 'Only Celebrate can change an event''s status or plan limits' using errcode = '42501';
  end if;
  if area_access(new.id, 'settings') <> 'edit' then
    -- Without settings access, only the fields of the member's own areas may change.
    if area_access(new.id, 'guests') <> 'edit' and (new.final_count is distinct from old.final_count or new.final_count_at is distinct from old.final_count_at) then
      raise exception 'You can''t change this event''s settings' using errcode = '42501';
    end if;
    if area_access(new.id, 'photos') <> 'edit' and new.photos_enabled is distinct from old.photos_enabled then
      raise exception 'You can''t change this event''s settings' using errcode = '42501';
    end if;
    if (to_jsonb(new) - array['final_count','final_count_at','photos_enabled','updated_at'])
       is distinct from (to_jsonb(old) - array['final_count','final_count_at','photos_enabled','updated_at']) then
      raise exception 'You can''t change this event''s settings' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

-- Files: website and invitation images, and the photo album.
drop policy if exists "event assets editors write" on storage.objects;
drop policy if exists "event assets editors delete" on storage.objects;
create policy "event assets editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'event-assets' and can_edit_area(((storage.foldername(name))[1])::uuid, array['website','invitation','settings','messages']));
create policy "event assets editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'event-assets' and can_edit_area(((storage.foldername(name))[1])::uuid, array['website','invitation','settings','messages']));
drop policy if exists "event photos editors delete" on storage.objects;
create policy "event photos editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'event-photos' and can_edit_area(((storage.foldername(name))[1])::uuid, array['photos']));

-- Invites carry their access into the membership.
create or replace function accept_pending_invites() returns void
language plpgsql security definer set search_path = public as $$
declare uemail text;
begin
  select email into uemail from auth.users where id = auth.uid();
  if uemail is null then return; end if;
  insert into event_members(event_id, user_id, role, permissions)
    select event_id, auth.uid(), role, permissions from event_invites
    where lower(email) = lower(uemail) and accepted_at is null
  on conflict do nothing;
  update event_invites set accepted_at = now()
    where lower(email) = lower(uemail) and accepted_at is null;
end $$;
