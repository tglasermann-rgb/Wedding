import { describe, expect, it } from "vitest";
import { computeStats } from "@/lib/data";
import { matchesAudience } from "@/lib/messaging/audience";
import { invitedSessionIds, isInvitedTo, listedByGuest, publicSessions, sessionsForGuests } from "@/lib/sessions";
import type { GuestWithContext, SessionRow } from "@/lib/types";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

const wedding = { id: "wedding", invite_all: true };
const shabbat = { id: "shabbat", invite_all: false };
const pool = { id: "pool", invite_all: false };
const sessions = [shabbat, pool, wedding];

const guest = (id: string, invited: string[] | undefined, status: "yes" | "pending" = "pending") =>
  ({ id, household_id: `h-${id}`, is_child: false, household: { id: `h-${id}`, name: id, token: id, side: null, tags: [] },
    rsvps: invited?.includes("wedding") && status === "yes" ? [{ session_id: "wedding", status: "yes" }] : [], invited }) as unknown as GuestWithContext;

describe("who is invited to what", () => {
  it("opens invite-all sessions to everyone and the rest to listed guests", () => {
    expect(invitedSessionIds(sessions, [])).toEqual(["wedding"]);
    expect(invitedSessionIds(sessions, ["shabbat", "pool"])).toEqual(["shabbat", "pool", "wedding"]);
  });

  it("treats a guest without a list as invited to everything", () => {
    expect(isInvitedTo({}, "pool")).toBe(true);
    expect(isInvitedTo({ invited: ["wedding"] }, "pool")).toBe(false);
  });

  it("shows a household the sessions anyone in it is invited to, and strangers only the open ones", () => {
    expect(sessionsForGuests(sessions, [{ invited: ["wedding"] }, { invited: ["shabbat", "wedding"] }]).map((s) => s.id)).toEqual(["shabbat", "wedding"]);
    expect(publicSessions(sessions).map((s) => s.id)).toEqual(["wedding"]);
  });

  it("groups listed invitations by guest", () => {
    expect(listedByGuest([{ guest_id: "a", session_id: "x" }, { guest_id: "a", session_id: "y" }, { guest_id: "b", session_id: "x" }]))
      .toEqual(new Map([["a", ["x", "y"]], ["b", ["x"]]]));
  });

  it("counts and messages only the guests invited to a session", () => {
    const monica = guest("monica", ["shabbat", "pool", "wedding"], "yes");
    const daniel = guest("daniel", ["wedding"]);
    const stats = computeStats([monica, daniel], sessions.map((s) => ({ ...s, name: s.id })) as SessionRow[], []);
    expect(stats.bySession.find((b) => b.session.id === "shabbat")!.byStatus).toEqual({ pending: 1, yes: 0, no: 0, maybe: 0 });
    expect(stats.bySession.find((b) => b.session.id === "wedding")!.byStatus).toEqual({ pending: 1, yes: 1, no: 0, maybe: 0 });
    expect(matchesAudience(daniel, { sessionId: "shabbat" })).toBe(false);
    expect(matchesAudience(monica, { sessionId: "shabbat" })).toBe(true);
    expect(matchesAudience(daniel, { sessionId: "wedding", rsvp: ["pending"] })).toBe(true);
  });
});
