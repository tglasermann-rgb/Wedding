-- When a guest agreed on their RSVP page to receive text messages (web-form SMS consent). Additive only.
alter table guests add column if not exists sms_consent_at timestamptz;
