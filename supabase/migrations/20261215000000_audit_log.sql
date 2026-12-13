-- Who changed what: every insert, update and delete on an event's planning data, for the super-admin's Activity tab.
-- Written by triggers, so it covers the dashboard, the RSVP page and anything else that writes.

create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  event_id uuid,             -- no foreign key: the history outlives a deleted event
  actor uuid,                -- auth user, when a logged-in person made the change
  actor_email text,
  actor_kind text not null,  -- user | guest (RSVP page, anonymous) | system (server jobs and admin actions)
  table_name text not null,
  op text not null check (op in ('insert', 'update', 'delete')),
  row_id text,
  label text,                -- human name of the row: a guest's name, a task's title…
  changes jsonb              -- update: {column: [old, new]}; insert: the new row; delete: the old row (so it can be put back)
);
create index audit_log_at on audit_log (at desc);
create index audit_log_event on audit_log (event_id, at desc);
create index audit_log_actor on audit_log (actor, at desc);

alter table audit_log enable row level security;
create policy "admins read audit" on audit_log for select using (is_platform_admin());

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
  diff jsonb := '{}';
  k text;
  v_old jsonb;
  v_new jsonb;
  uid uuid := auth.uid();
  claims_role text := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '');
  lbl text;
  eid uuid;
  gid uuid;
begin
  -- Rows removed because their parent was deleted are covered by the parent's entry
  -- (by the time this runs, a cascading parent is already gone).
  if tg_op = 'DELETE' and (
       (tg_table_name <> 'events' and not exists (select 1 from events where id = (r ->> 'event_id')::uuid))
    or (r ? 'household_id' and not exists (select 1 from households where id = (r ->> 'household_id')::uuid))
    or (r ? 'guest_id' and not exists (select 1 from guests where id = (r ->> 'guest_id')::uuid))
    or (r ? 'layout_id' and not exists (select 1 from venue_layouts where id = (r ->> 'layout_id')::uuid))
    or (r ? 'guest_a' and not exists (select 1 from guests where id in ((r ->> 'guest_a')::uuid, (r ->> 'guest_b')::uuid) having count(*) = 2))
  ) then return null; end if;

  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(r) loop
      -- Moving things around the seating canvas and bookkeeping columns are noise.
      continue when k in ('updated_at', 'x', 'y', 'w', 'h', 'rotation', 'last_run_at');
      v_old := o -> k; v_new := r -> k;
      if v_old is distinct from v_new then
        diff := diff || jsonb_build_object(k, jsonb_build_array(
          case when length(v_old::text) > 300 then to_jsonb('(long value)'::text) else v_old end,
          case when length(v_new::text) > 300 then to_jsonb('(long value)'::text) else v_new end));
      end if;
    end loop;
    if diff = '{}' then return null; end if;
  end if;

  eid := case when tg_table_name = 'events' then (r ->> 'id')::uuid else (r ->> 'event_id')::uuid end;

  gid := (r ->> 'guest_id')::uuid;
  lbl := case
    when tg_table_name = 'guests' then nullif(trim(concat_ws(' ', r ->> 'first_name', r ->> 'last_name')), '')
    when tg_table_name = 'event_members' then (select email from auth.users where id = (r ->> 'user_id')::uuid)
    when tg_table_name = 'seating_constraints' then
      (select concat_ws(' & ', (select trim(concat_ws(' ', first_name, last_name)) from guests where id = (r ->> 'guest_a')::uuid),
                               (select trim(concat_ws(' ', first_name, last_name)) from guests where id = (r ->> 'guest_b')::uuid)))
    when gid is not null then (select trim(concat_ws(' ', first_name, last_name)) from guests where id = gid)
    else coalesce(r ->> 'title', r ->> 'name', r ->> 'label', r ->> 'caption', r ->> 'uploader_name')
  end;
  if tg_table_name = 'seat_assignments' then
    lbl := concat_ws(' → ', lbl, (select label from seating_tables where id = (r ->> 'table_id')::uuid));
  elsif tg_table_name = 'rsvp_responses' and tg_op <> 'DELETE' then
    lbl := concat_ws(': ', lbl, r ->> 'status');
  end if;

  insert into audit_log (event_id, actor, actor_email, actor_kind, table_name, op, row_id, label, changes)
  values (
    eid, uid, (select email from auth.users where id = uid),
    case when uid is not null then 'user' when claims_role = 'anon' then 'guest' else 'system' end,
    tg_table_name, lower(tg_op),
    coalesce(r ->> 'id', r ->> 'guest_id', r ->> 'user_id', r ->> 'event_id'),
    lbl,
    case tg_op when 'UPDATE' then diff else r end
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'events', 'households', 'guests', 'rsvp_responses', 'rsvp_questions', 'event_sessions', 'event_sites',
    'tasks', 'timeline_items', 'message_templates', 'campaigns', 'automations',
    'venue_layouts', 'seating_tables', 'seat_assignments', 'seating_constraints', 'layout_items',
    'event_members', 'photos'
  ] loop
    execute format('create trigger audit after insert or update or delete on %I for each row execute function audit_row()', t);
  end loop;
end $$;
