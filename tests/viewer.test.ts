import { describe, expect, it } from "vitest";
import { buildViewerData, invitationStatus, isViewerToken, matchesSearch, newViewerToken } from "@/lib/viewer";
import type { SessionRow } from "@/lib/types";
import { guest } from "./fixtures";

const s = (id: string, invite_all = true) => ({ id, event_id: "e1", name: id, starts_at: null, venue_name: null, address: null, map_url: null, dress_code: null, sort: 0, invite_all }) as SessionRow;

describe("view-only RSVP page", () => {
  const sessions = [s("Welcome"), s("Ceremony")];
  const hh = (id: string, name: string) => ({ household_id: id, household: { id, name, token: "secret-token", side: null, tags: [] } });
  const guests = [
    guest({ id: "1", first_name: "Mónica", last_name: "Sichel", email: "m@x.com", phone: "+1555", notes: "private", ...hh("h1", "Mónica & Chris"), rsvps: [{ session_id: "Welcome", status: "yes" }, { session_id: "Ceremony", status: "yes" }], invited: ["Welcome", "Ceremony"] }),
    guest({ id: "2", first_name: "Chris", last_name: "Moltmann", ...hh("h1", "Mónica & Chris"), rsvps: [{ session_id: "Welcome", status: "no" }, { session_id: "Ceremony", status: "no" }], invited: ["Welcome", "Ceremony"] }),
    guest({ id: "3", first_name: "Leo", is_child: true, ...hh("h2", "Leo Family"), rsvps: [], invited: ["Ceremony"] }),
  ];

  it("counts people, invitations and each event", () => {
    const d = buildViewerData(guests, sessions);
    expect(d.people).toEqual({ yes: 1, no: 1, waiting: 1 });
    expect(d.invitations).toEqual({ total: 2, yes: 1, no: 0, waiting: 1 });
    expect(d.sessions.find((x) => x.id === "Ceremony")).toMatchObject({ adults: 1, kids: 0, people: { yes: 1, no: 1, waiting: 1 } });
    expect(d.list.find((i) => i.name === "Leo Family")?.people[0].bySession).toEqual([{ id: "Ceremony", status: "pending" }]);
  });

  it("never sends contact details, notes or RSVP tokens to the page", () => {
    const json = JSON.stringify(buildViewerData(guests, sessions));
    for (const secret of ["m@x.com", "+1555", "private", "secret-token"]) expect(json).not.toContain(secret);
  });

  it("finds people by any part of their name, ignoring accents and case", () => {
    const d = buildViewerData(guests, sessions);
    const inv = d.list.find((i) => i.name === "Mónica & Chris")!;
    expect(matchesSearch(inv, "monica")).toBe(true);
    expect(matchesSearch(inv, "MOLT")).toBe(true);
    expect(matchesSearch(inv, "leo")).toBe(false);
  });

  it("summarises an invitation", () => {
    expect(invitationStatus([{ status: "no" }, { status: "no" }])).toBe("no");
    expect(invitationStatus([{ status: "no" }, { status: "maybe" }])).toBe("maybe");
    expect(invitationStatus([{ status: "pending" }, { status: "yes" }])).toBe("yes");
  });

  it("makes long random tokens", () => {
    const t = newViewerToken();
    expect(isViewerToken(t)).toBe(true);
    expect(isViewerToken("abc")).toBe(false);
  });
});
