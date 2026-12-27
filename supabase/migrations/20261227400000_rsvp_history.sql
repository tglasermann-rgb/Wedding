-- RSVP history: a permanent, add-only copy of every RSVP response, answer, dietary note and meal choice,
-- written the moment it changes. It is a safety net, so that a guest's answer can always be found again
-- even if the guest, the invitation, the event part or the whole event is later deleted.
--
-- Additive only: one new table, triggers on existing tables, and a first copy of what is there today.
-- No existing row is changed.
--  * No foreign keys: rows outlive whatever they describe. Names are copied in, so they still read well.
--  * Rows can only be added: updates, deletes and truncates are refused.
--  * Private: RLS on; only the platform admin can read it. Guests and hosts cannot read or write it.
--  * Never in the way: if writing the history fails, the guest's RSVP still saves (a warning is logged).

create table if not exists rsvp_history (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  event_id uuid not null,
  event_slug text,
  household_id uuid,
  household_name text,
  guest_id uuid,
  guest_name text,
  kind text not null check (kind in ('response', 'answer', 'dietary', 'meal')),
  op text not null check (op in ('insert', 'update', 'delete', 'snapshot')),
  session_id uuid,             -- kind = response
  session_name text,
  status text,                 -- kind = response: yes | no | maybe | pending
  previous_status text,
  channel text,                -- web | whatsapp | email | admin
  responded_at timestamptz,
  question_id uuid,            -- kind = answer
  question_label text,
  value text,                  -- answer, dietary note or meal (null on a delete)
  previous_value text,
  actor uuid,                  -- logged-in user who made the change, if any
  actor_kind text not null     -- user | guest | system
);
create index if not exists rsvp_history_event on rsvp_history (event_id, at desc);
create index if not exists rsvp_history_guest on rsvp_history (guest_id, at desc);

alter table rsvp_history enable row level security;
drop policy if exists "admins read rsvp history" on rsvp_history;
create policy "admins read rsvp history" on rsvp_history for select using (is_platform_admin());
revoke all on rsvp_history from anon, authenticated;
grant select on rsvp_history to authenticated; -- still limited to the platform admin by the policy above

-- Add-only: nobody, not even the service key, can change or remove a row through normal SQL.
create or replace function rsvp_history_add_only() returns trigger
language plpgsql as $$
begin
  raise exception 'rsvp_history is add-only: rows cannot be changed or deleted';
end $$;
drop trigger if exists rsvp_history_add_only on rsvp_history;
create trigger rsvp_history_add_only before update or delete on rsvp_history
  for each row execute function rsvp_history_add_only();
drop trigger if exists rsvp_history_no_truncate on rsvp_history;
create trigger rsvp_history_no_truncate before truncate on rsvp_history
  for each statement execute function rsvp_history_add_only();

create or replace function rsvp_history_put(h rsvp_history) returns void
language sql security definer set search_path = public as $$
  insert into rsvp_history (event_id, event_slug, household_id, household_name, guest_id, guest_name, kind, op,
    session_id, session_name, status, previous_status, channel, responded_at,
    question_id, question_label, value, previous_value, actor, actor_kind)
  values (h.event_id, h.event_slug, h.household_id, h.household_name, h.guest_id, h.guest_name, h.kind, h.op,
    h.session_id, h.session_name, h.status, h.previous_status, h.channel, h.responded_at,
    h.question_id, h.question_label, h.value, h.previous_value, h.actor, h.actor_kind)
$$;
revoke execute on function rsvp_history_put(rsvp_history) from public, anon, authenticated;

create or replace function rsvp_history_record() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  uid uuid;
  claims_role text;
  k text;
  gid uuid;
  eid uuid;
  last rsvp_history;
  h rsvp_history;
begin
  begin
    if tg_table_name = 'guests' then
      gid := (r ->> 'id')::uuid;
    else
      gid := (r ->> 'guest_id')::uuid;
    end if;
    eid := (r ->> 'event_id')::uuid;
    uid := auth.uid();
    claims_role := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');

    h.event_id := eid;
    h.guest_id := gid;
    h.op := lower(tg_op);
    h.actor := uid;
    h.actor_kind := case when uid is not null then 'user' when claims_role = 'anon' then 'guest' else 'system' end;

    -- Names as they are now; when the guest (or more) is being deleted, fall back to the last copy we kept.
    select e.slug into h.event_slug from events e where e.id = eid;
    select trim(concat_ws(' ', g.first_name, g.last_name)), g.household_id, hh.name
      into h.guest_name, h.household_id, h.household_name
      from guests g left join households hh on hh.id = g.household_id where g.id = gid;
    if tg_table_name = 'guests' then
      h.guest_name := nullif(trim(concat_ws(' ', r ->> 'first_name', r ->> 'last_name')), '');
      h.household_id := (r ->> 'household_id')::uuid;
      select name into h.household_name from households where id = h.household_id;
    end if;
    if h.guest_name is null or h.household_name is null or h.event_slug is null then
      select * into last from rsvp_history x where x.guest_id = gid order by x.id desc limit 1;
      h.guest_name := coalesce(h.guest_name, last.guest_name);
      h.household_id := coalesce(h.household_id, last.household_id);
      h.household_name := coalesce(h.household_name, last.household_name);
      h.event_slug := coalesce(h.event_slug, last.event_slug);
    end if;

    if tg_table_name = 'rsvp_responses' then
      if tg_op = 'UPDATE' and o -> 'status' = r -> 'status' and o -> 'channel' = r -> 'channel'
         and o -> 'responded_at' = r -> 'responded_at' then
        return null;
      end if;
      h.kind := 'response';
      h.session_id := (r ->> 'session_id')::uuid;
      select name into h.session_name from event_sessions where id = h.session_id;
      if h.session_name is null then
        select x.session_name into h.session_name from rsvp_history x
          where x.session_id = h.session_id and x.session_name is not null order by x.id desc limit 1;
      end if;
      h.status := case when tg_op = 'DELETE' then null else r ->> 'status' end;
      h.previous_status := case when tg_op = 'DELETE' then r ->> 'status' else o ->> 'status' end;
      h.channel := r ->> 'channel';
      h.responded_at := (r ->> 'responded_at')::timestamptz;
      perform rsvp_history_put(h);
    elsif tg_table_name = 'rsvp_answers' then
      if tg_op = 'UPDATE' and o -> 'value' = r -> 'value' then return null; end if;
      h.kind := 'answer';
      h.question_id := (r ->> 'question_id')::uuid;
      select label into h.question_label from rsvp_questions where id = h.question_id;
      if h.question_label is null then
        select x.question_label into h.question_label from rsvp_history x
          where x.question_id = h.question_id and x.question_label is not null order by x.id desc limit 1;
      end if;
      h.value := case when tg_op = 'DELETE' then null else r ->> 'value' end;
      h.previous_value := case when tg_op = 'DELETE' then r ->> 'value' else o ->> 'value' end;
      perform rsvp_history_put(h);
    else
      -- guests: only the RSVP form's dietary note and meal choice.
      foreach k in array array['dietary', 'meal'] loop
        continue when tg_op = 'UPDATE' and (o -> k) is not distinct from (r -> k);
        continue when tg_op <> 'UPDATE' and nullif(r ->> k, '') is null;
        h.kind := k;
        h.value := case when tg_op = 'DELETE' then null else r ->> k end;
        h.previous_value := case when tg_op = 'DELETE' then r ->> k else o ->> k end;
        perform rsvp_history_put(h);
      end loop;
    end if;
  exception when others then
    -- The history is a backup: it must never stop a guest from answering.
    raise warning 'rsvp_history: could not record % on % (%)', tg_op, tg_table_name, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function rsvp_history_record() from public, anon, authenticated;

drop trigger if exists rsvp_history on rsvp_responses;
create trigger rsvp_history after insert or update or delete on rsvp_responses
  for each row execute function rsvp_history_record();
drop trigger if exists rsvp_history on rsvp_answers;
create trigger rsvp_history after insert or update or delete on rsvp_answers
  for each row execute function rsvp_history_record();
drop trigger if exists rsvp_history on guests;
create trigger rsvp_history after insert or update of dietary, meal or delete on guests
  for each row execute function rsvp_history_record();

-- First copy: everything there is today, so the history starts complete. Runs once.
do $$
begin
  if exists (select 1 from rsvp_history where op = 'snapshot') then return; end if;

  insert into rsvp_history (event_id, event_slug, household_id, household_name, guest_id, guest_name, kind, op,
    session_id, session_name, status, channel, responded_at, actor_kind)
  select r.event_id, e.slug, g.household_id, hh.name, r.guest_id, trim(concat_ws(' ', g.first_name, g.last_name)),
    'response', 'snapshot', r.session_id, s.name, r.status::text, r.channel::text, r.responded_at, 'system'
  from rsvp_responses r
  join events e on e.id = r.event_id
  left join guests g on g.id = r.guest_id
  left join households hh on hh.id = g.household_id
  left join event_sessions s on s.id = r.session_id;

  insert into rsvp_history (event_id, event_slug, household_id, household_name, guest_id, guest_name, kind, op,
    question_id, question_label, value, actor_kind)
  select a.event_id, e.slug, g.household_id, hh.name, a.guest_id, trim(concat_ws(' ', g.first_name, g.last_name)),
    'answer', 'snapshot', a.question_id, q.label, a.value, 'system'
  from rsvp_answers a
  join events e on e.id = a.event_id
  left join guests g on g.id = a.guest_id
  left join households hh on hh.id = g.household_id
  left join rsvp_questions q on q.id = a.question_id;

  insert into rsvp_history (event_id, event_slug, household_id, household_name, guest_id, guest_name, kind, op, value, actor_kind)
  select g.event_id, e.slug, g.household_id, hh.name, g.id, trim(concat_ws(' ', g.first_name, g.last_name)),
    k.kind, 'snapshot', k.value, 'system'
  from guests g
  join events e on e.id = g.event_id
  left join households hh on hh.id = g.household_id
  cross join lateral (values ('dietary', g.dietary), ('meal', g.meal)) k(kind, value)
  where nullif(k.value, '') is not null;
end $$;
