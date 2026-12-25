import { describe, expect, it } from "vitest";
import { renderTemplate, templateVariables } from "@/lib/messaging/render-template";
import { guestStatus, resolveAudience } from "@/lib/messaging/audience";
import { nextStatus } from "@/lib/messaging/status";
import { guest } from "./fixtures";

describe("renderTemplate", () => {
  it("replaces variables and blanks unknown ones", () => {
    expect(renderTemplate("Hi {{ first_name }}, {{x}}!", { first_name: "Anna" })).toBe("Hi Anna, !");
  });
  it("lists variables in order without duplicates", () => {
    expect(templateVariables("{{a}} {{b}} {{a}}")).toEqual(["a", "b"]);
  });
});

describe("audience", () => {
  const gs = [
    guest({ id: "1", email: "a@x.com", rsvps: [{ session_id: "s1", status: "yes" }] }),
    guest({ id: "2", email: "b@x.com", rsvps: [{ session_id: "s1", status: "pending" }] }),
    guest({ id: "3", rsvps: [] }),
    guest({ id: "4", email: "d@x.com", email_opt_out: true }),
    guest({ id: "5", email: "e@x.com", household_id: "h2", household: { id: "h2", name: "B", token: "t", side: "novio", tags: ["trabajo"] } }),
  ];
  it("aggregates rsvp status", () => {
    expect(guestStatus(guest({ id: "x", rsvps: [{ session_id: "a", status: "no" }, { session_id: "b", status: "maybe" }] }))).toBe("maybe");
    expect(guestStatus(guest({ id: "x", rsvps: [{ session_id: "a", status: "no" }] }))).toBe("no");
    expect(guestStatus(guest({ id: "x" }))).toBe("pending");
  });
  it("sends one message per invitation, to its contact", () => {
    // Guests 1–4 share household h1: its contact is guest 1 (the first with an email).
    const r = resolveAudience(gs, { rsvp: ["pending"] }, "email");
    expect(r.recipients.map((x) => [x.guest.id, x.to])).toEqual([["1", "a@x.com"], ["5", "e@x.com"]]);
    expect(r.skippedNoContact).toEqual([]);
  });
  it("reports invitations without a contact once", () => {
    const r = resolveAudience([guest({ id: "a", household_id: "h9", household: { id: "h9", name: "C", token: "t", side: null, tags: [] } }), guest({ id: "b", household_id: "h9", household: { id: "h9", name: "C", token: "t", side: null, tags: [] } })], {}, "email");
    expect(r.recipients).toEqual([]);
    expect(r.skippedNoContact.map((g) => g.id)).toEqual(["a"]);
  });
  it("can keep only invitations nobody in which has an email", () => {
    const h3 = { id: "h3", name: "D", token: "t3", side: null, tags: [] };
    const h4 = { id: "h4", name: "E", token: "t4", side: null, tags: [] };
    const list = [
      ...gs.map((g) => ({ ...g, phone: "+13055550100" })),
      guest({ id: "6", phone: "+13055550106", household_id: "h3", household: h3 }),
      guest({ id: "7", phone: "+13055550107", email: "g@x.com", email_opt_out: true, household_id: "h4", household: h4 }),
    ];
    expect(resolveAudience(list, {}, "whatsapp").recipients.map((x) => x.guest.id)).toEqual(["1", "5", "6", "7"]);
    // h1 and h2 have an email; h4's only email opted out, so it counts as no email.
    expect(resolveAudience(list, { noEmail: true }, "whatsapp").recipients.map((x) => x.guest.id)).toEqual(["6", "7"]);
  });
  it("can send to only the invitations picked by name", () => {
    const r = resolveAudience(gs, { householdIds: ["h2"], includeChildren: false }, "email");
    expect(r.recipients.map((x) => x.guest.id)).toEqual(["5"]);
  });
  it("filters by tag and side", () => {
    expect(resolveAudience(gs, { tags: ["trabajo"] }, "email").recipients.map((x) => x.guest.id)).toEqual(["5"]);
    expect(resolveAudience(gs, { side: "novio" }, "email").recipients).toHaveLength(1);
  });
});

describe("nextStatus", () => {
  it("never regresses", () => {
    expect(nextStatus("read", "delivered")).toBe("read");
    expect(nextStatus("sent", "delivered")).toBe("delivered");
  });
  it("ignores failures after delivery", () => {
    expect(nextStatus("delivered", "failed")).toBe("delivered");
    expect(nextStatus("sending", "failed")).toBe("failed");
  });
});
