-- Optional Sender transactional campaign per event. Sender's API takes the "From" name from the campaign,
-- so a campaign whose sender name is the couple's ("Nicole & Tom") makes guests see their names instead of
-- "Celebrate". Empty = the platform campaign (SENDER_TRANSACTIONAL_ID). Additive only.
alter table public.events add column if not exists sender_campaign_id text;
