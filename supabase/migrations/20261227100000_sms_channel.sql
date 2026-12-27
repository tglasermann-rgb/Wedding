-- Text messages (SMS via Twilio) as a third message channel. Additive only.
alter type message_channel add value if not exists 'sms';
alter type rsvp_channel add value if not exists 'sms';
alter table guests add column if not exists sms_opt_out boolean not null default false;
