-- Digital invitation (envelope, liner, seal, music) per event, and an email layout per template.
alter table event_sites add column if not exists invitation jsonb not null default '{}'::jsonb;
alter table message_templates add column if not exists layout text not null default 'letter';
do $$ begin
  alter table message_templates add constraint message_templates_layout_check check (layout in ('letter', 'envelope'));
exception when duplicate_object then null; end $$;
