-- Website builder v2: template customizations (palette, fonts, overlay).
-- theme_id now holds the template id (editorial, garden, minimal, golden, midnight);
-- legacy ids (classic, modern) are mapped in lib/site/templates.ts.
alter table event_sites add column if not exists style jsonb not null default '{}'::jsonb;
