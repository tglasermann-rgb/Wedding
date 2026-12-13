-- A 30-day trash for guests and invitations, merging duplicate guests, and "not a duplicate" marks.
-- Additive only: no existing row is changed. Deletes keep working as before; they now also leave a copy in the trash.

-- Trash ---------------------------------------------------------------------------------------------
create table if not exists trash (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  kind text not null check (kind in ('guest', 'household', 'merge')),
  label text not null,
  data jsonb not null,
  deleted_by uuid,
  deleted_by_email text,
  deleted_at timestamptz not null default now()
);
create index if not exists trash_event on trash (event_id, deleted_at desc);
alter table trash enable row level security;
-- Members see what was deleted; rows are only written by the functions below.
create policy "members read" on trash for select using (is_event_member(event_id));

-- Everything a set of guests carries: their invitation, answers, events, seats, check-ins and messages.
create or replace function trash_snapshot(hid uuid, gids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'household', (select to_jsonb(h) from households h where h.id = hid),
    'guests', coalesce((select jsonb_agg(to_jsonb(g) order by g.created_at) from guests g where g.id = any (gids)), '[]'),
    'rsvp_responses', coalesce((select jsonb_agg(to_jsonb(r)) from rsvp_responses r where r.guest_id = any (gids)), '[]'),
    'rsvp_answers', coalesce((select jsonb_agg(to_jsonb(a)) from rsvp_answers a where a.guest_id = any (gids)), '[]'),
    'session_invites', coalesce((select jsonb_agg(to_jsonb(i)) from session_invites i where i.guest_id = any (gids)), '[]'),
    'session_checkins', coalesce((select jsonb_agg(to_jsonb(c)) from session_checkins c where c.guest_id = any (gids)), '[]'),
    'seat_assignments', coalesce((select jsonb_agg(to_jsonb(s)) from seat_assignments s where s.guest_id = any (gids)), '[]'),
    'seating_constraints', coalesce((select jsonb_agg(to_jsonb(c)) from seating_constraints c where c.guest_a = any (gids) or c.guest_b = any (gids)), '[]'),
    'messages', coalesce((select jsonb_agg(to_jsonb(m)) from messages m where m.guest_id = any (gids)), '[]'),
    'message_events', coalesce((select jsonb_agg(to_jsonb(e)) from message_events e join messages m on m.id = e.message_id where m.guest_id = any (gids)), '[]')
  );
$$;

create or replace function trash_put(eid uuid, k text, lbl text, d jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into trash (event_id, kind, label, data, deleted_by, deleted_by_email)
  values (eid, k, lbl, d, auth.uid(), (select email from auth.users where id = auth.uid()));
  delete from trash where deleted_at < now() - interval '30 days';
end $$;

-- Internal helpers: only the triggers and functions here call them.
revoke execute on function trash_snapshot(uuid, uuid[]) from public, anon, authenticated;
revoke execute on function trash_put(uuid, text, text, jsonb) from public, anon, authenticated;

-- A whole invitation: one entry with everyone on it. Its guests then skip their own entries.
create or replace function trash_household() returns trigger
language plpgsql security definer set search_path = public as $$
declare gids uuid[];
begin
  if current_setting('celebrate.skip_trash', true) = 'on' then return old; end if;
  -- The event itself is being deleted: nothing to keep.
  if not exists (select 1 from events where id = old.event_id) then return old; end if;
  select array_agg(id) into gids from guests where household_id = old.id;
  if gids is not null then
    perform trash_put(old.event_id, 'household', old.name, trash_snapshot(old.id, gids));
    perform set_config('celebrate.trashing', coalesce(current_setting('celebrate.trashing', true), '') || old.id::text || ',', true);
  end if;
  return old;
end $$;
drop trigger if exists trash_household on households;
create trigger trash_household before delete on households for each row execute function trash_household();

create or replace function trash_guest() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('celebrate.skip_trash', true) = 'on' then return old; end if;
  if position(old.household_id::text in coalesce(current_setting('celebrate.trashing', true), '')) > 0 then return old; end if;
  if not exists (select 1 from events where id = old.event_id) then return old; end if;
  perform trash_put(old.event_id, 'guest', trim(concat_ws(' ', old.first_name, old.last_name)), trash_snapshot(old.household_id, array[old.id]));
  return old;
end $$;
drop trigger if exists trash_guest on guests;
create trigger trash_guest before delete on guests for each row execute function trash_guest();

-- Puts a trash entry back as it was. Things deleted since (an event, a table, a question) are skipped.
create or replace function restore_from_trash(tid uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  t trash;
  d jsonb;
  gids uuid[];
  m jsonb;
begin
  select * into t from trash where id = tid;
  if t.id is null then raise exception 'This is no longer in the trash'; end if;
  if not can_edit_area(t.event_id, array['guests']) then raise exception 'You can''t restore guests' using errcode = '42501'; end if;
  if t.deleted_at < now() - interval '30 days' then raise exception 'This was deleted more than 30 days ago'; end if;
  d := t.data;
  select array_agg((x ->> 'id')::uuid) into gids from jsonb_array_elements(d -> 'guests') x;

  insert into households select * from jsonb_populate_record(null::households, d -> 'household') on conflict (id) do nothing;
  insert into guests select * from jsonb_populate_recordset(null::guests, d -> 'guests') on conflict (id) do nothing;
  -- New guests inherit their invitation's events; put back exactly the ones they had.
  delete from session_invites where guest_id = any (gids);
  insert into session_invites select * from jsonb_populate_recordset(null::session_invites, d -> 'session_invites') r
    where exists (select 1 from event_sessions s where s.id = r.session_id) on conflict do nothing;
  insert into rsvp_responses select * from jsonb_populate_recordset(null::rsvp_responses, d -> 'rsvp_responses') r
    where exists (select 1 from event_sessions s where s.id = r.session_id) on conflict do nothing;
  insert into rsvp_answers select * from jsonb_populate_recordset(null::rsvp_answers, d -> 'rsvp_answers') r
    where exists (select 1 from rsvp_questions q where q.id = r.question_id) on conflict do nothing;
  insert into session_checkins select * from jsonb_populate_recordset(null::session_checkins, d -> 'session_checkins') r
    where exists (select 1 from event_sessions s where s.id = r.session_id) on conflict do nothing;
  insert into seat_assignments select * from jsonb_populate_recordset(null::seat_assignments, d -> 'seat_assignments') r
    where exists (select 1 from seating_tables x where x.id = r.table_id)
      and not exists (select 1 from seat_assignments y where y.layout_id = r.layout_id and y.guest_id = r.guest_id);
  insert into seating_constraints select * from jsonb_populate_recordset(null::seating_constraints, d -> 'seating_constraints') r
    where exists (select 1 from guests a where a.id = r.guest_a) and exists (select 1 from guests b where b.id = r.guest_b)
    on conflict do nothing;
  for m in select * from jsonb_array_elements(d -> 'messages') loop
    -- Campaigns, automations and templates deleted since are left blank.
    if not exists (select 1 from campaigns where id = (m ->> 'campaign_id')::uuid) then m := m || '{"campaign_id": null}'; end if;
    if not exists (select 1 from automations where id = (m ->> 'automation_id')::uuid) then m := m || '{"automation_id": null}'; end if;
    if not exists (select 1 from message_templates where id = (m ->> 'template_id')::uuid) then m := m || '{"template_id": null}'; end if;
    insert into messages select * from jsonb_populate_record(null::messages, m) on conflict do nothing;
  end loop;
  insert into message_events select * from jsonb_populate_recordset(null::message_events, d -> 'message_events') r
    where exists (select 1 from messages x where x.id = r.message_id) on conflict do nothing;

  delete from trash where id = tid;
  return t.label;
end $$;

-- Duplicates --------------------------------------------------------------------------------------
-- Pairs someone marked "not a duplicate" (two cousins with the same name), stored with guest_a < guest_b.
create table if not exists guest_not_duplicates (
  event_id uuid not null references events (id) on delete cascade,
  guest_a uuid not null references guests (id) on delete cascade,
  guest_b uuid not null references guests (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (guest_a, guest_b),
  check (guest_a < guest_b)
);
create index if not exists guest_not_duplicates_event on guest_not_duplicates (event_id);
alter table guest_not_duplicates enable row level security;
create policy "members read" on guest_not_duplicates for select using (is_event_member(event_id));
create policy "editors insert" on guest_not_duplicates for insert with check (can_edit_area(event_id, array['guests']));
create policy "editors delete" on guest_not_duplicates for delete using (can_edit_area(event_id, array['guests']));

-- Merges `drop_id` into `keep_id`: answers, events, seats, check-ins and messages move over, missing details are
-- filled in, then `drop_id` is removed. A copy of it goes to the trash first, so the merge can be undone.
create or replace function merge_guests(keep_id uuid, drop_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k guests; d guests;
begin
  select * into k from guests where id = keep_id;
  select * into d from guests where id = drop_id;
  if k.id is null or d.id is null or k.id = d.id or k.event_id <> d.event_id then raise exception 'Pick two different guests of the same event'; end if;
  if not can_edit_area(k.event_id, array['guests']) then raise exception 'You can''t change guests' using errcode = '42501'; end if;

  perform trash_put(d.event_id, 'merge',
    trim(concat_ws(' ', d.first_name, d.last_name)) || ' (merged into ' || trim(concat_ws(' ', k.first_name, k.last_name)) || ')',
    trash_snapshot(d.household_id, array[d.id]));

  update guests set
    last_name = coalesce(nullif(trim(k.last_name), ''), d.last_name),
    email = coalesce(nullif(trim(k.email), ''), d.email),
    phone = coalesce(nullif(trim(k.phone), ''), d.phone),
    locale = coalesce(k.locale, d.locale),
    dietary = coalesce(nullif(trim(k.dietary), ''), d.dietary),
    meal = coalesce(nullif(trim(k.meal), ''), d.meal),
    notes = nullif(trim(concat_ws(E'\n', nullif(trim(k.notes), ''), case when trim(coalesce(d.notes, '')) <> trim(coalesce(k.notes, '')) then nullif(trim(d.notes), '') end)), ''),
    tags = (select coalesce(array_agg(distinct x), '{}') from unnest(k.tags || d.tags) x),
    needs = (select coalesce(array_agg(distinct x), '{}') from unnest(k.needs || d.needs) x),
    checked_in_at = coalesce(k.checked_in_at, d.checked_in_at),
    email_opt_out = k.email_opt_out or d.email_opt_out,
    whatsapp_opt_out = k.whatsapp_opt_out or d.whatsapp_opt_out
  where id = k.id;

  -- An answer beats "no reply".
  delete from rsvp_responses kr using rsvp_responses dr
    where kr.guest_id = k.id and dr.guest_id = d.id and kr.session_id = dr.session_id and kr.status = 'pending' and dr.status <> 'pending';
  update rsvp_responses set guest_id = k.id where guest_id = d.id and session_id not in (select session_id from rsvp_responses where guest_id = k.id);
  update rsvp_answers set guest_id = k.id where guest_id = d.id and question_id not in (select question_id from rsvp_answers where guest_id = k.id);
  insert into session_invites (session_id, guest_id, event_id) select session_id, k.id, event_id from session_invites where guest_id = d.id on conflict do nothing;
  insert into session_checkins (session_id, guest_id, event_id, checked_in_at) select session_id, k.id, event_id, checked_in_at from session_checkins where guest_id = d.id on conflict do nothing;
  update seat_assignments set guest_id = k.id where guest_id = d.id and layout_id not in (select layout_id from seat_assignments where guest_id = k.id);
  update seating_constraints set guest_a = k.id where guest_a = d.id and guest_b <> k.id;
  update seating_constraints set guest_b = k.id where guest_b = d.id and guest_a <> k.id;
  update messages set guest_id = k.id where guest_id = d.id;

  perform set_config('celebrate.skip_trash', 'on', true);
  delete from guests where id = d.id;
  -- Their invitation, now empty, goes too (its copy is in the trash entry above).
  delete from households h where h.id = d.household_id and not exists (select 1 from guests g where g.household_id = h.id);
  perform set_config('celebrate.skip_trash', 'off', true);
end $$;

-- Keep the who-changed-what log complete when that log exists.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'audit_row') then
    create trigger audit after insert or update or delete on guest_not_duplicates for each row execute function audit_row();
  end if;
end $$;
