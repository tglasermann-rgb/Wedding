-- Each event decides whether guests get a QR entry pass for check-in at the door.
-- On by default, so nothing changes for existing events until the hosts turn it off.
-- Additive only: one new column.
alter table events add column if not exists checkin_qr boolean not null default true;
