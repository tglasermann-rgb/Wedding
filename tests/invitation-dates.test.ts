import { describe, expect, it } from "vitest";
import { invitationDates } from "@/lib/invitation-dates";

const ev = { event_date: "2027-04-01", timezone: "America/Bogota", locale: "en" };
const welcome = { starts_at: "2027-04-02T01:30:00+00:00" }; // Thu Apr 1, 8:30 PM in Bogotá
const shabbat = { starts_at: "2027-04-03T00:00:00+00:00" }; // Fri Apr 2, 7 PM
const ceremony = { starts_at: "2027-04-04T01:00:00+00:00" }; // Sat Apr 3, 8 PM

describe("invitationDates", () => {
  it("shows first to last day when the events fall on several days", () => {
    expect(invitationDates(ev, [ceremony, welcome, shabbat])).toMatchObject({ long: "April 1 – 3, 2027", short: "April 1 – 3, 2027", range: true });
  });
  it("shows the one day, in the event's time zone, for a single event", () => {
    expect(invitationDates(ev, [ceremony])).toMatchObject({ long: "Saturday, April 3, 2027", short: "April 3, 2027", range: false });
  });
  it("treats events on the same local day as one day", () => {
    expect(invitationDates(ev, [ceremony, { starts_at: "2027-04-04T03:00:00+00:00" }]).range).toBe(false);
  });
  it("spans months and years", () => {
    expect(invitationDates(ev, [{ starts_at: "2027-03-31T15:00:00Z" }, { starts_at: "2027-04-02T15:00:00Z" }]).short).toBe("March 31 – April 2, 2027");
    expect(invitationDates(ev, [{ starts_at: "2026-12-31T15:00:00Z" }, { starts_at: "2027-01-01T15:00:00Z" }]).short).toBe("December 31, 2026 – January 1, 2027");
  });
  it("falls back to the event date without timed events", () => {
    expect(invitationDates(ev, [{ starts_at: null }])).toMatchObject({ long: "Thursday, April 1, 2027", short: "April 1, 2027", range: false });
    expect(invitationDates({ ...ev, event_date: null }, []).long).toBe("");
  });
});
