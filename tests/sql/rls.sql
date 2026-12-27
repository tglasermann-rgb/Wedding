-- RLS isolation tests. Run with scripts/test-sql.sh. Fails (raises) on first violation.
\set ON_ERROR_STOP on
\pset tuples_only on
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'ana@x.com'),
  ('00000000-0000-0000-0000-00000000000b', 'beto@x.com'),
  ('00000000-0000-0000-0000-0000000000ad', 'admin@x.com');
insert into platform_admins values ('00000000-0000-0000-0000-0000000000ad');
insert into events (id, slug, title) values
  ('e0000000-0000-0000-0000-00000000000a', 'boda-ana', 'Boda Ana'),
  ('e0000000-0000-0000-0000-00000000000b', 'bar-beto', 'Bar Mitzvah Beto');
insert into event_invites (event_id, email) values ('e0000000-0000-0000-0000-00000000000a', 'ANA@x.com');
insert into event_members values ('e0000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'viewer');
insert into households (id, event_id, name) values
  ('a0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Fam A'),
  ('a0000000-0000-0000-0000-00000000000b', 'e0000000-0000-0000-0000-00000000000b', 'Fam B');
insert into guests (event_id, household_id, first_name) values
  ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a', 'Invitado A'),
  ('e0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000b', 'Invitado B');

create function assert(cond boolean, msg text) returns void language plpgsql as
  $$ begin if not cond then raise exception 'ASSERT FAILED: %', msg; end if; end $$;
grant execute on function assert(boolean, text) to authenticated, anon;

-- anon sees nothing
set role anon;
select assert((select count(*) from events) = 0, 'anon cannot read events');
select assert((select count(*) from guests) = 0, 'anon cannot read guests');
reset role;

-- Ana: invite becomes membership, sees only her event
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select assert((select count(*) from events) = 0, 'before accepting invite Ana sees nothing');
select accept_pending_invites();
select assert((select count(*) from events) = 1, 'Ana sees exactly her event');
select assert((select count(*) from guests) = 1 and (select first_name from guests) = 'Invitado A', 'Ana sees only her guests');
insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a', 'Nuevo');
select assert((select count(*) from guests) = 2, 'owner can insert guests');
insert into tasks (event_id, title) values ('e0000000-0000-0000-0000-00000000000a', 'Book the venue');
insert into timeline_items (event_id, start_time, title) values ('e0000000-0000-0000-0000-00000000000a', '16:00', 'Ceremony');
select assert((select count(*) from tasks) = 1, 'owner sees own tasks');
do $$ begin
  insert into tasks (event_id, title) values ('e0000000-0000-0000-0000-00000000000b', 'nope');
  raise exception 'ASSERT FAILED: Ana added a task to another event';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000b', 'Intruso');
  raise exception 'ASSERT FAILED: Ana inserted into another event';
exception when insufficient_privilege then null; end $$;
update guests set first_name = 'hack' where event_id = 'e0000000-0000-0000-0000-00000000000b';
do $$ begin
  insert into events (slug, title) values ('nuevo-evento', 'x');
  raise exception 'ASSERT FAILED: non-admin created an event';
exception when insufficient_privilege then null; end $$;
do $$ begin
  perform claim_messages(10);
  raise exception 'ASSERT FAILED: authenticated can call claim_messages';
exception when insufficient_privilege then null; end $$;
reset role;
select assert((select first_name from guests where event_id = 'e0000000-0000-0000-0000-00000000000b') = 'Invitado B', 'cross-tenant update had no effect');

-- Beto is a viewer: can read, cannot write
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select assert((select count(*) from guests) = 1, 'viewer reads own event');
select assert((select count(*) from tasks) = 0, 'viewer of B cannot see tasks of A');
do $$ begin
  insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-00000000000b', 'x');
  raise exception 'ASSERT FAILED: viewer inserted';
exception when insufficient_privilege then null; end $$;

-- Platform admin sees everything
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select assert((select count(*) from events) = 2, 'admin sees all events');
select assert((select count(*) from tasks) = 1 and (select count(*) from timeline_items) = 1, 'admin sees planner rows');
insert into events (slug, title) values ('admin-creado', 'Creado por admin');
reset role;

-- Dispatcher queue claims each message once
insert into message_templates (id, event_id, channel, name, body) values
  ('70000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', 'email', 't', 'hola');
insert into messages (event_id, guest_id, channel, to_address, template_id)
  select event_id, id, 'email', 'a@x.com', '70000000-0000-0000-0000-000000000001' from guests where event_id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select count(*) from claim_messages(1)) = 1, 'claims batch size');
select assert((select count(*) from claim_messages(10)) = 1, 'claims the remaining one');
select assert((select count(*) from claim_messages(10)) = 0, 'nothing left to claim');

-- Billing: members read their own billing; only the server or an admin changes status and limits
insert into event_billing (event_id, plan, stripe_customer_id, status) values
  ('e0000000-0000-0000-0000-00000000000a', 'complete', 'cus_a', 'active'),
  ('e0000000-0000-0000-0000-00000000000b', 'essential', 'cus_b', 'active');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select assert((select count(*) from event_billing) = 1 and (select stripe_customer_id from event_billing) = 'cus_a', 'owner sees only her billing');
update events set title = 'Boda de Ana' where id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select title from events where id = 'e0000000-0000-0000-0000-00000000000a') = 'Boda de Ana', 'owner can still edit details');
do $$ begin
  update events set status = 'active' where id = 'e0000000-0000-0000-0000-00000000000a';
  raise exception 'ASSERT FAILED: owner activated her own event';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update events set limits = '{"max_guests": 99999, "max_messages": 99999}' where id = 'e0000000-0000-0000-0000-00000000000a';
  raise exception 'ASSERT FAILED: owner raised her own limits';
exception when insufficient_privilege then null; end $$;
do $$ begin
  update event_billing set status = 'active', plan = 'destination';
  if exists (select 1 from event_billing where plan = 'destination') then raise exception 'ASSERT FAILED: owner changed her plan'; end if;
end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
update events set status = 'active' where id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select status::text from events where id = 'e0000000-0000-0000-0000-00000000000a') = 'active', 'admin can activate');
reset role;

-- Team access per area: Caro edits guests and only sees seating; Dani only does check-in.
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000c', 'caro@x.com'),
  ('00000000-0000-0000-0000-00000000000d', 'dani@x.com');
insert into event_members (event_id, user_id, role, permissions) values
  ('e0000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c', 'editor', '{"guests":"edit","seating":"view","tasks":"none","settings":"none"}'),
  ('e0000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d', 'viewer', '{"checkin":"edit"}');
insert into venue_layouts (event_id, name) values ('e0000000-0000-0000-0000-00000000000a', 'Salón 1');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select assert(area_access('e0000000-0000-0000-0000-00000000000a', 'guests') = 'edit' and area_access('e0000000-0000-0000-0000-00000000000a', 'seating') = 'view'
  and area_access('e0000000-0000-0000-0000-00000000000a', 'website') = 'edit', 'custom access, editor default for the rest');
insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a', 'De Caro');
select assert(exists (select 1 from guests where first_name = 'De Caro'), 'guests editor adds a guest');
update venue_layouts set name = 'Hackeada' where event_id = 'e0000000-0000-0000-0000-00000000000a';
select assert(not exists (select 1 from venue_layouts where name = 'Hackeada'), 'seating viewer cannot rename the floor plan');
select assert((select count(*) from venue_layouts where event_id = 'e0000000-0000-0000-0000-00000000000a') = 1, 'seating viewer still reads the floor plan');
do $$ begin
  insert into tasks (event_id, title) values ('e0000000-0000-0000-0000-00000000000a', 'Sneaky');
  raise exception 'ASSERT FAILED: no-tasks member added a task';
exception when insufficient_privilege then null; end $$;
update events set final_count = 120 where id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select final_count from events where id = 'e0000000-0000-0000-0000-00000000000a') = 120, 'guests editor sets the final count');
do $$ begin
  update events set title = 'Robada' where id = 'e0000000-0000-0000-0000-00000000000a';
  raise exception 'ASSERT FAILED: member without settings renamed the event';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into event_members (event_id, user_id, role) values ('e0000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', 'owner');
  raise exception 'ASSERT FAILED: member added someone to the team';
exception when insufficient_privilege then null; end $$;
select assert(not is_event_owner('e0000000-0000-0000-0000-00000000000a'), 'member is not an owner');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
update guests set first_name = 'Llegó' where first_name = 'De Caro';
select assert(exists (select 1 from guests where first_name = 'Llegó'), 'check-in member updates a guest');
do $$ begin
  insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-00000000000a', 'Colado');
  raise exception 'ASSERT FAILED: check-in member added a guest';
exception when insufficient_privilege then null; end $$;
delete from guests where first_name = 'Llegó';
select assert(exists (select 1 from guests where first_name = 'Llegó'), 'check-in member cannot delete guests');
update events set photos_enabled = false where id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select photos_enabled from events where id = 'e0000000-0000-0000-0000-00000000000a'), 'check-in member cannot turn off photos');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select assert(is_event_owner('e0000000-0000-0000-0000-00000000000a') and area_access('e0000000-0000-0000-0000-00000000000a', 'settings') = 'edit', 'owner keeps full access');
update events set title = 'Boda de Ana y Caro' where id = 'e0000000-0000-0000-0000-00000000000a';
select assert((select title from events where id = 'e0000000-0000-0000-0000-00000000000a') = 'Boda de Ana y Caro', 'owner edits settings');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select assert(area_access('e0000000-0000-0000-0000-00000000000a', 'guests') = 'none' and area_access('e0000000-0000-0000-0000-00000000000b', 'guests') = 'view', 'non-member has none; old viewer keeps view');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
-- Audit log: who changed what
select assert(not exists (select 1 from audit_log), 'hosts cannot read the audit log');
insert into tasks (event_id, title) values ('e0000000-0000-0000-0000-00000000000a', 'Book the band');
update tasks set title = 'Book the band!', notes = 'jazz' where title = 'Book the band';
insert into seating_tables (layout_id, event_id, label, capacity) select id, event_id, 'Mesa 1', 10 from venue_layouts where event_id = 'e0000000-0000-0000-0000-00000000000a';
update seating_tables set x = coalesce(x, 0) + 5 where label = 'Mesa 1';
reset role;
select assert((select count(*) from audit_log where table_name = 'tasks' and op = 'insert' and label = 'Book the band'
  and actor = '00000000-0000-0000-0000-00000000000a' and actor_email is not null and actor_kind = 'user') = 1, 'audit records who added a task');
select assert((select changes -> 'title' ->> 1 from audit_log where table_name = 'tasks' and op = 'update') = 'Book the band!'
  and (select changes ? 'notes' and not changes ? 'id' from audit_log where table_name = 'tasks' and op = 'update'), 'audit keeps only the changed columns');
select assert(exists (select 1 from audit_log where table_name = 'seating_tables' and op = 'insert' and label = 'Mesa 1') and not exists (select 1 from audit_log where table_name = 'seating_tables' and op = 'update'), 'moving a table on the canvas is not logged');
select assert(exists (select 1 from audit_log where table_name = 'guests' and op = 'update' and label = 'Llegó'
  and actor = '00000000-0000-0000-0000-00000000000d'), 'audit records the check-in helper''s guest change');
set request.jwt.claim.sub = '';
delete from households where id = 'a0000000-0000-0000-0000-00000000000a';
select assert((select count(*) from audit_log where op = 'delete' and table_name = 'households') = 1
  and not exists (select 1 from audit_log where op = 'delete' and table_name = 'guests'), 'a cascade logs only the parent');
select assert((select actor_kind from audit_log where op = 'delete' and table_name = 'households') = 'system', 'server-side changes are marked system');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select assert(exists (select 1 from audit_log), 'platform admins read the audit log');
reset role;
set role authenticated;
-- Per-session invitations
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
-- its own invitation, so earlier blocks can't remove it
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000005e5', 'e0000000-0000-0000-0000-00000000000a', 'Fam Shabbat');
insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000005e5', 'Invitada Shabbat');
insert into event_sessions (id, event_id, name, invite_all) values ('5e550000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-00000000000a', 'Shabbat dinner', false);
insert into event_sessions (event_id, name) values ('e0000000-0000-0000-0000-00000000000a', 'Wedding');
select assert((select invite_all from event_sessions where name = 'Wedding'), 'sessions are open to everyone unless chosen otherwise');
select assert(is_invited((select id from event_sessions where name = 'Wedding'), (select id from guests where household_id = 'a0000000-0000-0000-0000-0000000005e5' limit 1)), 'everyone is invited to an open session');
insert into session_invites (session_id, guest_id, event_id)
  select '5e550000-0000-0000-0000-00000000000a', id, event_id from guests where household_id = 'a0000000-0000-0000-0000-0000000005e5';
select assert(is_invited('5e550000-0000-0000-0000-00000000000a', (select id from guests where household_id = 'a0000000-0000-0000-0000-0000000005e5' limit 1)), 'an invited guest is invited');
insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000005e5', 'Primo');
select assert(is_invited('5e550000-0000-0000-0000-00000000000a', (select id from guests where first_name = 'Primo')), 'someone added to the invitation inherits its events');
do $$ begin
  insert into session_invites (session_id, guest_id, event_id)
    select '5e550000-0000-0000-0000-00000000000a', id, event_id from guests where event_id = 'e0000000-0000-0000-0000-00000000000b' limit 1;
  if found then raise exception 'ASSERT FAILED: invited a guest from another event'; end if;
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  delete from session_invites where session_id = '5e550000-0000-0000-0000-00000000000a';
  if found then raise exception 'ASSERT FAILED: a viewer removed an invitation'; end if;
end $$;
reset role;
select assert(not is_invited('5e550000-0000-0000-0000-00000000000a', (select id from guests where event_id = 'e0000000-0000-0000-0000-00000000000b' limit 1)), 'a guest who is not listed is not invited');

-- Seating and check-in per event
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into venue_layouts (id, event_id, name, session_id) values
  ('5e550000-0000-0000-0000-0000000000f1', 'e0000000-0000-0000-0000-00000000000a', 'Shabbat room', '5e550000-0000-0000-0000-00000000000a');
select assert((select session_id from venue_layouts where id = '5e550000-0000-0000-0000-0000000000f1') = '5e550000-0000-0000-0000-00000000000a', 'a floor plan can belong to one event');
select assert((select count(*) from venue_layouts where event_id = 'e0000000-0000-0000-0000-00000000000a' and session_id is null) >= 1, 'existing floor plans stay the main plan');
do $$ begin
  insert into venue_layouts (event_id, name, session_id) values ('e0000000-0000-0000-0000-00000000000b', 'Ajena', '5e550000-0000-0000-0000-00000000000a');
  raise exception 'ASSERT FAILED: a plan used another celebration''s event';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
insert into session_checkins (session_id, guest_id, event_id)
  select '5e550000-0000-0000-0000-00000000000a', id, event_id from guests where first_name = 'Invitada Shabbat';
select assert((select count(*) from session_checkins) = 1, 'check-in member checks a guest in at one event');
select assert((select checked_in_at from guests where first_name = 'Invitada Shabbat') is null, 'an event check-in leaves the general check-in alone');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select assert((select count(*) from session_checkins) = 0, 'other events cannot see the arrivals');
reset role;
select from (select set_config('test.primo', id::text, false) from guests where first_name = 'Primo') x;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  insert into session_checkins (session_id, guest_id, event_id)
    values ('5e550000-0000-0000-0000-00000000000a', current_setting('test.primo')::uuid, 'e0000000-0000-0000-0000-00000000000a');
  raise exception 'ASSERT FAILED: an outsider checked a guest in';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
delete from event_sessions where id = '5e550000-0000-0000-0000-00000000000a';
select assert((select session_id from venue_layouts where id = '5e550000-0000-0000-0000-0000000000f1') is null, 'deleting an event keeps its floor plan as a main plan');
select assert((select count(*) from session_checkins) = 0, 'deleting an event clears its arrivals');
reset role;

-- Trash, restore and merging duplicates
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000007a5', 'e0000000-0000-0000-0000-00000000000a', 'Fam Papelera');
insert into guests (id, event_id, household_id, first_name, last_name) values
  ('9a000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000007a5', 'Rosa', 'Papelera'),
  ('9a000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000007a5', 'Rafa', 'Papelera');
insert into rsvp_responses (guest_id, session_id, event_id, status)
  select '9a000000-0000-0000-0000-000000000001', id, event_id, 'yes' from event_sessions where name = 'Wedding';
delete from guests where id = '9a000000-0000-0000-0000-000000000001';
select assert((select count(*) from trash where kind = 'guest' and label = 'Rosa Papelera') = 1, 'a deleted guest goes to the trash');
select assert((select deleted_by from trash where label = 'Rosa Papelera') = '00000000-0000-0000-0000-00000000000a', 'the trash remembers who deleted it');
select restore_from_trash((select id from trash where label = 'Rosa Papelera'));
select assert(exists (select 1 from guests where id = '9a000000-0000-0000-0000-000000000001'), 'restoring brings the guest back');
select assert((select status from rsvp_responses where guest_id = '9a000000-0000-0000-0000-000000000001') = 'yes', 'with their RSVP');
select assert(not exists (select 1 from trash where label = 'Rosa Papelera'), 'and empties that trash entry');
delete from households where id = 'a0000000-0000-0000-0000-0000000007a5';
select assert((select count(*) from trash where kind = 'household' and label = 'Fam Papelera') = 1, 'a deleted invitation is one trash entry');
select assert(not exists (select 1 from trash where kind = 'guest' and label like '%Papelera'), 'its guests are not listed one by one');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select assert((select count(*) from trash) = 0, 'other events cannot see the trash');
do $$ begin
  perform restore_from_trash((select id from trash limit 1));
  raise exception 'ASSERT FAILED: a stranger restored from the trash';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
do $$ begin
  perform trash_put('e0000000-0000-0000-0000-00000000000a', 'guest', 'Falso', '{}');
  raise exception 'ASSERT FAILED: clients can write to the trash';
exception when insufficient_privilege then null; end $$;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
reset role;
select assert((select count(*) from households where id = 'a0000000-0000-0000-0000-0000000007a5') = 0, 'the invitation is gone until restored');
set role authenticated;
select restore_from_trash((select id from trash where label = 'Fam Papelera'));
select assert((select count(*) from guests where household_id = 'a0000000-0000-0000-0000-0000000007a5') = 2, 'restoring an invitation brings everyone back');

-- Merge: the same person added twice, by two people
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000007b1', 'e0000000-0000-0000-0000-00000000000a', 'Brief (novia)'),
  ('a0000000-0000-0000-0000-0000000007b2', 'e0000000-0000-0000-0000-00000000000a', 'Brief (mamá)');
insert into guests (id, event_id, household_id, first_name, last_name, email, dietary) values
  ('9b000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000007b1', 'Bassia', 'Brief', null, null),
  ('9b000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-0000000007b2', 'Bassia', 'Brif', 'bassia@x.com', 'vegan');
insert into rsvp_responses (guest_id, session_id, event_id, status) select '9b000000-0000-0000-0000-000000000001', id, event_id, 'pending' from event_sessions where name = 'Wedding';
insert into rsvp_responses (guest_id, session_id, event_id, status) select '9b000000-0000-0000-0000-000000000002', id, event_id, 'yes' from event_sessions where name = 'Wedding';
select merge_guests('9b000000-0000-0000-0000-000000000001', '9b000000-0000-0000-0000-000000000002');
select assert(not exists (select 1 from guests where id = '9b000000-0000-0000-0000-000000000002'), 'the duplicate is gone');
select assert((select email from guests where id = '9b000000-0000-0000-0000-000000000001') = 'bassia@x.com'
  and (select dietary from guests where id = '9b000000-0000-0000-0000-000000000001') = 'vegan', 'missing details are filled in');
select assert((select status from rsvp_responses where guest_id = '9b000000-0000-0000-0000-000000000001') = 'yes', 'an answer beats no reply');
select assert(not exists (select 1 from households where id = 'a0000000-0000-0000-0000-0000000007b2'), 'the empty invitation goes too');
select assert((select count(*) from trash where kind = 'merge') = 1 and not exists (select 1 from trash where label = 'Brief (mamá)' or label = 'Bassia Brif'), 'one trash entry for the merge');
select restore_from_trash((select id from trash where kind = 'merge'));
select assert(exists (select 1 from guests where id = '9b000000-0000-0000-0000-000000000002' and household_id = 'a0000000-0000-0000-0000-0000000007b2'), 'a merge can be undone');
insert into guest_not_duplicates (event_id, guest_a, guest_b) values ('e0000000-0000-0000-0000-00000000000a', '9b000000-0000-0000-0000-000000000001', '9b000000-0000-0000-0000-000000000002');
select assert((select count(*) from guest_not_duplicates) = 1, 'a pair can be marked as not a duplicate');
reset role;

-- Budget & vendors: private to members who can see the Budget tab.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into event_budgets (event_id, total, currency) values ('e0000000-0000-0000-0000-00000000000a', 25000, 'MXN');
insert into vendors (id, event_id, category, name, status, cost) values ('7e000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-00000000000a', 'Venue', 'Hacienda', 'booked', 12000);
insert into vendor_payments (event_id, vendor_id, label, amount, due_date) values ('e0000000-0000-0000-0000-00000000000a', '7e000000-0000-0000-0000-000000000001', 'Deposit', 4000, '2026-01-01');
select assert((select count(*) from vendor_payments) = 1, 'owner adds a vendor and a payment');
do $$ begin
  insert into vendor_payments (event_id, vendor_id, amount) values ('e0000000-0000-0000-0000-00000000000b', '7e000000-0000-0000-0000-000000000001', 1);
  raise exception 'ASSERT FAILED: payment attached to another event''s vendor';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
-- Caro's access was set tab by tab before the Budget tab existed: she sees nothing.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select assert(area_access('e0000000-0000-0000-0000-00000000000a', 'budget') = 'none', 'per-tab helper gets no budget access');
select assert((select count(*) from vendors) = 0 and (select count(*) from vendor_payments) = 0 and (select count(*) from event_budgets) = 0, 'per-tab helper cannot read the budget');
do $$ begin
  insert into vendors (event_id, name) values ('e0000000-0000-0000-0000-00000000000a', 'Colado');
  raise exception 'ASSERT FAILED: per-tab helper added a vendor';
exception when insufficient_privilege then null; end $$;
-- Beto (not a member) sees nothing either.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select assert((select count(*) from vendors) = 0, 'outsider cannot read vendors');
reset role;
-- Given view access, Caro reads but cannot change it.
update event_members set permissions = permissions || '{"budget":"view"}' where user_id = '00000000-0000-0000-0000-00000000000c';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select assert((select count(*) from vendors) = 1, 'budget viewer reads vendors');
update vendors set cost = 1 where name = 'Hacienda';
select assert((select cost from vendors where name = 'Hacienda') = 12000, 'budget viewer cannot change a cost');
reset role;

-- Deleting a whole event still works and leaves nothing in the trash.
insert into events (id, slug, title) values ('e0000000-0000-0000-0000-0000000000cc', 'borrar', 'Borrar');
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000000cc', 'e0000000-0000-0000-0000-0000000000cc', 'Fam C');
insert into guests (event_id, household_id, first_name) values ('e0000000-0000-0000-0000-0000000000cc', 'a0000000-0000-0000-0000-0000000000cc', 'Ce');
delete from events where id = 'e0000000-0000-0000-0000-0000000000cc';
select assert(not exists (select 1 from trash where event_id = 'e0000000-0000-0000-0000-0000000000cc'), 'deleting an event skips the trash');

-- RSVP history: every answer is kept, add-only, and survives deleting the guest, the invitation or the event.
insert into events (id, slug, title) values ('e0000000-0000-0000-0000-0000000000d1', 'historial', 'Historial');
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000000d1', 'e0000000-0000-0000-0000-0000000000d1', 'Fam Historial');
insert into guests (id, event_id, household_id, first_name, last_name) values
  ('9d000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-0000000000d1', 'Ana', 'Gómez'),
  ('9d000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-0000000000d1', 'a0000000-0000-0000-0000-0000000000d1', 'Beto', 'Gómez');
insert into event_sessions (id, event_id, name) values ('5d000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'Ceremony');
insert into rsvp_questions (id, event_id, label) values ('9e000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'Song request');
-- A guest answers from the RSVP page (anonymous).
reset request.jwt.claim.sub;
set request.jwt.claims = '{"role":"anon"}';
insert into rsvp_responses (guest_id, session_id, event_id, status, channel, responded_at) values
  ('9d000000-0000-0000-0000-000000000001', '5d000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'yes', 'web', now()),
  ('9d000000-0000-0000-0000-000000000002', '5d000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'no', 'web', now());
insert into rsvp_answers (question_id, guest_id, event_id, value) values ('9e000000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-0000000000d1', 'Bésame mucho');
update guests set dietary = 'Vegan', meal = 'Fish' where id = '9d000000-0000-0000-0000-000000000001';
update rsvp_responses set status = 'maybe', responded_at = now() + interval '1 minute' where guest_id = '9d000000-0000-0000-0000-000000000001';
reset request.jwt.claims;
select assert((select count(*) from rsvp_history where event_id = 'e0000000-0000-0000-0000-0000000000d1' and kind = 'response') = 3
  and exists (select 1 from rsvp_history where guest_name = 'Ana Gómez' and household_name = 'Fam Historial' and session_name = 'Ceremony'
                and event_slug = 'historial' and op = 'update' and previous_status = 'yes' and status = 'maybe' and actor_kind = 'guest'),
  'history keeps each RSVP, with names and the change');
select assert(exists (select 1 from rsvp_history where kind = 'answer' and question_label = 'Song request' and value = 'Bésame mucho')
  and exists (select 1 from rsvp_history where kind = 'dietary' and value = 'Vegan') and exists (select 1 from rsvp_history where kind = 'meal' and value = 'Fish'),
  'history keeps answers, dietary notes and meals');
-- Renaming a guest is not an RSVP change.
update guests set first_name = 'Anita' where id = '9d000000-0000-0000-0000-000000000001';
select assert((select count(*) from rsvp_history where guest_id = '9d000000-0000-0000-0000-000000000001' and kind in ('dietary', 'meal')) = 2, 'a rename adds nothing');
-- Deleting a guest, then the whole event: the answers are still there, with readable names.
delete from guests where id = '9d000000-0000-0000-0000-000000000002';
select assert(exists (select 1 from rsvp_history where guest_id = '9d000000-0000-0000-0000-000000000002' and kind = 'response' and op = 'delete'
  and previous_status = 'no' and guest_name = 'Beto Gómez' and session_name = 'Ceremony'), 'a deleted guest''s RSVP is kept');
delete from events where id = 'e0000000-0000-0000-0000-0000000000d1';
select assert((select count(*) from rsvp_history where event_id = 'e0000000-0000-0000-0000-0000000000d1') >= 8
  and exists (select 1 from rsvp_history where event_id = 'e0000000-0000-0000-0000-0000000000d1' and op = 'delete' and previous_status = 'maybe'
                and guest_name = 'Anita Gómez' and session_name = 'Ceremony' and event_slug = 'historial'),
  'the history outlives a deleted event');
-- Add-only, even for the owner of the database.
do $$ begin
  delete from rsvp_history;
  raise exception 'ASSERT FAILED: history row deleted';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
do $$ begin
  update rsvp_history set status = 'yes';
  raise exception 'ASSERT FAILED: history row changed';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
do $$ begin
  truncate rsvp_history;
  raise exception 'ASSERT FAILED: history truncated';
exception when others then if sqlerrm like 'ASSERT FAILED%' then raise; end if; end $$;
-- Private: guests and hosts see nothing; only the platform admin reads it.
set role anon;
do $$ begin
  perform 1 from rsvp_history;
  raise exception 'ASSERT FAILED: anon read the history';
exception when insufficient_privilege then null; end $$;
do $$ begin
  insert into rsvp_history (event_id, kind, op, actor_kind) values ('e0000000-0000-0000-0000-00000000000a', 'response', 'insert', 'guest');
  raise exception 'ASSERT FAILED: anon wrote the history';
exception when insufficient_privilege then null; end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select assert(not exists (select 1 from rsvp_history), 'hosts cannot read the RSVP history');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000ad';
select assert(exists (select 1 from rsvp_history), 'the platform admin reads the RSVP history');
reset role;
-- If the history ever fails, the guest's RSVP still saves.
alter table rsvp_history add constraint rsvp_history_test_break check (kind <> 'response') not valid;
insert into events (id, slug, title) values ('e0000000-0000-0000-0000-0000000000d2', 'historial-2', 'H2');
insert into households (id, event_id, name) values ('a0000000-0000-0000-0000-0000000000d2', 'e0000000-0000-0000-0000-0000000000d2', 'Fam H2');
insert into guests (id, event_id, household_id, first_name) values ('9d000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-0000000000d2', 'a0000000-0000-0000-0000-0000000000d2', 'Ce');
insert into event_sessions (id, event_id, name) values ('5d000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-0000000000d2', 'Party');
insert into rsvp_responses (guest_id, session_id, event_id, status) values ('9d000000-0000-0000-0000-000000000003', '5d000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-0000000000d2', 'yes');
select assert((select status from rsvp_responses where guest_id = '9d000000-0000-0000-0000-000000000003') = 'yes', 'a broken history never blocks an RSVP');
alter table rsvp_history drop constraint rsvp_history_test_break;

select 'ALL RLS TESTS PASSED' as result;
