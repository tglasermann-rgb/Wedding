-- Who is invited to which part of the celebration (Shabbat dinner, welcome party, the wedding…).
-- Additive only: every existing session stays "everyone is invited", so nothing changes for events already in use.

alter table event_sessions add column invite_all boolean not null default true;
comment on column event_sessions.invite_all is 'true: every guest is invited; false: only the guests listed in session_invites';

create table session_invites (
  session_id uuid not null references event_sessions (id) on delete cascade,
  guest_id uuid not null references guests (id) on delete cascade,
  event_id uuid not null references events (id) on delete cascade,
  primary key (session_id, guest_id)
);
create index on session_invites (event_id);
create index on session_invites (guest_id);

alter table session_invites enable row level security;
create policy "members read" on session_invites for select using (is_event_member(event_id));
create policy "editors insert" on session_invites for insert with check (can_edit_area(event_id, array['guests']));
create policy "editors update" on session_invites for update using (can_edit_area(event_id, array['guests'])) with check (can_edit_area(event_id, array['guests']));
create policy "editors delete" on session_invites for delete using (can_edit_area(event_id, array['guests']));

-- Rows must belong to the session's own event.
create or replace function session_invites_check() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from event_sessions s join guests g on g.event_id = s.event_id
                 where s.id = new.session_id and g.id = new.guest_id and s.event_id = new.event_id) then
    raise exception 'session and guest must belong to the same event';
  end if;
  return new;
end $$;
create trigger session_invites_check before insert or update on session_invites for each row execute function session_invites_check();

-- Someone added to an invitation later (a plus-one, a new family member) joins the events the rest of it is invited to.
create or replace function guests_inherit_invites() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into session_invites (session_id, guest_id, event_id)
  select distinct si.session_id, new.id, new.event_id
  from session_invites si join guests g on g.id = si.guest_id
  where g.household_id = new.household_id and g.id <> new.id
  on conflict do nothing;
  return null;
end $$;
create trigger guests_inherit_invites after insert on guests for each row execute function guests_inherit_invites();

-- Is this guest invited to this session?
create or replace function is_invited(sid uuid, gid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select invite_all from event_sessions where id = sid), false)
      or exists (select 1 from session_invites where session_id = sid and guest_id = gid);
$$;

-- Keep the who-changed-what log complete when that log exists.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'audit_row') then
    create trigger audit after insert or update or delete on session_invites for each row execute function audit_row();
  end if;
end $$;
