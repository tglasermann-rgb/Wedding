-- Day-of check-in, guest photo album, and realtime activity for the host dashboard.

-- Check-in at the door ---------------------------------------------------------
alter table guests add column if not exists checked_in_at timestamptz;
create index if not exists guests_checked_in on guests (event_id) where checked_in_at is not null;

-- Guest photo album --------------------------------------------------------------
-- Guests upload from a QR code on the tables (no login): the upload goes through the
-- server with the event's photo token, so the table only needs member policies.
alter table events add column if not exists photo_token text not null default encode(gen_random_bytes(9), 'hex');
alter table events add column if not exists photos_enabled boolean not null default true;
create unique index if not exists events_photo_token on events (photo_token);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  path text not null,
  uploader_name text,
  caption text,
  width int,
  height int,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists photos_event on photos (event_id, created_at desc);
alter table photos enable row level security;
create policy "members read" on photos for select using (is_event_member(event_id));
create policy "editors update" on photos for update using (can_edit_event(event_id)) with check (can_edit_event(event_id));
create policy "editors delete" on photos for delete using (can_edit_event(event_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', true, 15728640, array['image/jpeg','image/png','image/webp','image/heic','image/heif'])
on conflict (id) do nothing;
create policy "event photos editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'event-photos' and can_edit_event(((storage.foldername(name))[1])::uuid));

-- Realtime: the dashboard listens for replies, check-ins and photos as they happen.
-- RLS still applies, so hosts only receive rows of their own events.
do $$
declare t text;
begin
  foreach t in array array['rsvp_responses','guests','photos'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
