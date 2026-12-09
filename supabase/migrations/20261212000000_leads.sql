-- Requests from the public "Create your page" form. Written by the server (service role)
-- after validation; only platform admins can read or change them.
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  phone text check (char_length(phone) <= 40),
  event_type text,
  event_date date,
  guest_count int check (guest_count between 0 and 100000),
  message text check (char_length(message) <= 4000),
  source text,
  status text not null default 'new' check (status in ('new','contacted','won','lost')),
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now()
);
create index if not exists leads_created_idx on leads (created_at desc);
create index if not exists leads_email_idx on leads (lower(email), created_at desc);

alter table leads enable row level security;
drop policy if exists "platform admins manage leads" on leads;
create policy "platform admins manage leads" on leads for all using (is_platform_admin()) with check (is_platform_admin());
