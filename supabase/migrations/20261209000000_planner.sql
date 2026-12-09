-- Planner upgrade: meals, guest tags/needs, final count, real-scale floor plans,
-- venue items, vendor share links, day-of timeline and tasks.

alter table events
  add column if not exists meal_options text[] not null default '{Chicken,Fish,Beef,Vegetarian,"Kids meal"}',
  add column if not exists final_count_due date,
  add column if not exists final_count int,
  add column if not exists final_count_at timestamptz;

alter table guests
  add column if not exists meal text,
  add column if not exists tags text[] not null default '{}',
  add column if not exists needs text[] not null default '{}';

-- Floor plans are drawn at 20 px per foot (see lib/seating/geometry.ts).
alter table venue_layouts
  add column if not exists share_token text not null unique default encode(gen_random_bytes(12), 'hex'),
  add column if not exists share_enabled boolean not null default false,
  add column if not exists share_seating boolean not null default false;

alter table seating_tables
  add column if not exists preset text,
  add column if not exists size_in int check (size_in is null or size_in between 12 and 600),
  add column if not exists one_sided boolean not null default false;

create table if not exists layout_items (
  id uuid primary key default gen_random_uuid(),
  layout_id uuid not null references venue_layouts(id) on delete cascade,
  event_id uuid not null references events(id) on delete cascade,
  kind text not null,
  label text not null,
  x real not null default 100,
  y real not null default 100,
  w real not null default 100,
  h real not null default 100,
  rotation real not null default 0
);
create index if not exists layout_items_layout on layout_items(layout_id);

create table if not exists timeline_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  day date,
  start_time time not null,
  end_time time,
  title text not null,
  notes text,
  location text,
  people text,
  created_at timestamptz not null default now()
);
create index if not exists timeline_items_event on timeline_items(event_id, day, start_time);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  title text not null,
  notes text,
  category text,
  assignee text,
  due_date date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists tasks_event on tasks(event_id, due_date);

do $$
declare t text;
begin
  foreach t in array array['layout_items','timeline_items','tasks']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "members read" on %I', t);
    execute format('drop policy if exists "editors insert" on %I', t);
    execute format('drop policy if exists "editors update" on %I', t);
    execute format('drop policy if exists "editors delete" on %I', t);
    execute format('create policy "members read" on %I for select using (is_event_member(event_id))', t);
    execute format('create policy "editors insert" on %I for insert with check (can_edit_event(event_id))', t);
    execute format('create policy "editors update" on %I for update using (can_edit_event(event_id)) with check (can_edit_event(event_id))', t);
    execute format('create policy "editors delete" on %I for delete using (can_edit_event(event_id))', t);
  end loop;
end $$;
