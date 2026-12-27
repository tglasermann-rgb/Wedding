-- Each event (ceremony, party, Shabbat dinner…) can say what guests should wear.
-- Shown on the website's schedule. Empty by default, so nothing changes until the hosts fill it in.
-- Additive only: one new nullable column.
alter table event_sessions add column if not exists dress_code text;
