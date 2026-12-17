import { describe, expect, it } from "vitest";
import { parseReply, validateRsvp, whatsappRsvpReply, type RsvpContext, type RsvpSubmission } from "@/lib/rsvp/logic";

const G = "11111111-1111-4111-8111-111111111111";
const S = "22222222-2222-4222-8222-222222222222";
const ctx: RsvpContext = {
  today: "2026-11-12", deadline: "2026-12-01", eventActive: true,
  householdGuestIds: [G], sessionIds: [S], maxPlusOnes: 1, existingPlusOnes: 0,
};
const sub = (p: Partial<RsvpSubmission> = {}): RsvpSubmission => ({
  token: "abcdefghij", responses: [{ guestId: G, sessionId: S, status: "yes" }], plusOnes: [], answers: [], dietary: [], meals: [], names: [], ...p,
});

describe("validateRsvp", () => {
  it("accepts a valid submission", () => expect(validateRsvp(sub(), ctx)).toBeNull());
  it("rejects after deadline", () => expect(validateRsvp(sub(), { ...ctx, today: "2026-12-02" })).toBe("deadline_passed"));
  it("rejects guests outside the household", () =>
    expect(validateRsvp(sub({ responses: [{ guestId: S, sessionId: S, status: "yes" }] }), ctx)).toBe("unknown_guest"));
  it("enforces plus-one limit", () =>
    expect(validateRsvp(sub({ plusOnes: [{ firstName: "A" }, { firstName: "B" }] }), ctx)).toBe("too_many_plus_ones"));
  it("rejects an answer for an event the guest isn't invited to", () => {
    expect(validateRsvp(sub(), { ...ctx, invited: { [G]: [] } })).toBe("unknown_session");
    expect(validateRsvp(sub(), { ...ctx, invited: { [G]: [S] } })).toBeNull();
  });
  it("rejects names for people outside the household", () => {
    expect(validateRsvp(sub({ names: [{ guestId: G, firstName: "Sofía" }] }), ctx)).toBeNull();
    expect(validateRsvp(sub({ names: [{ guestId: S, firstName: "Sofía" }] }), ctx)).toBe("unknown_guest");
  });
  it("rejects inactive events", () => expect(validateRsvp(sub(), { ...ctx, eventActive: false })).toBe("event_inactive"));
});

describe("parseReply", () => {
  it.each([
    ["Yes", "yes"], ["Yes, I'll be there!", "yes"], ["count me in", "yes"], ["RSVP_YES", "yes"], ["No", "no"], ["Can't make it", "no"], ["Maybe", "maybe"], ["not sure", "maybe"], ["STOP", "stop"], ["Unsubscribe", "stop"], ["hello", null],
    ["Sí", "yes"], ["si!", "yes"], ["Tal vez", "maybe"], ["quizás", "maybe"],
  ])("%s -> %s", (input, out) => expect(parseReply(input)).toBe(out));
});

describe("whatsappRsvpReply", () => {
  it("just thanks a single guest", () => expect(whatsappRsvpReply("yes", 1, "https://x/y?i=t")).toBe("Thank you! We saved your RSVP: Yes."));
  it("sends a family to the RSVP page to answer for everyone", () => {
    const r = whatsappRsvpReply("yes", 4, "https://x/y?i=t");
    expect(r).toContain("4 people");
    expect(r).toContain("https://x/y?i=t");
  });
});
