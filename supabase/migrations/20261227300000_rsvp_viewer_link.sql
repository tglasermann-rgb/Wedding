-- View-only RSVP link (/v/<token>) the hosts can give to parents: counts, a searchable list of who said
-- yes / no / hasn't answered, and recent replies. No contact details or personal RSVP links are shown.
-- Empty = no link. Turning it off clears the token; turning it on again issues a new one. Additive only.
alter table public.events add column if not exists viewer_token text unique;
