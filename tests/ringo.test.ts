import { describe, expect, it } from "vitest";
import { ringoGreeting, ringoProgress, ringoSteps, stepsFor, type RingoFacts } from "@/lib/ringo";
import type { SiteSection } from "@/lib/site/schema";

const sections: SiteSection[] = [
  { id: "hero", type: "hero", title: "Lucía & Mateo", subtitle: "", imageUrl: "" },
  { id: "story", type: "text", title: "Our story", body: "" },
  { id: "dress", type: "text", title: "Dress code", body: "Formal" },
  { id: "gifts", type: "gifts", title: "Registry", text: "", links: [] },
  { id: "gallery", type: "gallery", title: "Gallery", images: [], hidden: true },
];
const fresh: RingoFacts = {
  eventDate: null, rsvpDeadline: null, sessions: [{ name: "Ceremony", startsAt: null, venue: null, address: null }],
  site: { published: false, sections }, guests: 0, householdsNoContact: 0, attending: 0, chairs: 0, tables: 0,
  messagesSent: 0, timelineItems: 0, daysToGo: null,
};
const ids = (f: RingoFacts) => ringoProgress(ringoSteps(f)).todo.map((s) => s.id);

describe("Ringo", () => {
  it("starts with the date, then the details, the website and the guests", () => {
    expect(ids(fresh)).toEqual(["date", "sessions", "cover", "texts", "deadline", "publish", "guests", "contacts", "send", "registry", "timeline"]);
    expect(ringoGreeting(ringoProgress(ringoSteps(fresh)), null).mood).toBe("hello");
  });

  it("names what is missing", () => {
    const steps = ringoSteps({ ...fresh, sessions: [{ name: "Shabbat dinner", startsAt: "2027-03-05T19:00", venue: "Casa", address: null }], householdsNoContact: 3, guests: 10 });
    expect(steps.find((s) => s.id === "sessions")!.say).toContain("Shabbat dinner is missing the venue or address");
    expect(steps.find((s) => s.id === "texts")!.say).toContain("“Our story”");
    expect(steps.find((s) => s.id === "contacts")!.say).toContain("3 invitations have no email or phone");
  });

  it("skips hidden sections and counts only required steps in the progress", () => {
    const steps = ringoSteps(fresh);
    expect(steps.find((s) => s.id === "gallery")!.done).toBe(true);
    const p = ringoProgress(steps);
    expect(p.total).toBe(steps.filter((s) => !s.optional).length);
  });

  it("warns about chairs only once tables and answers exist", () => {
    expect(ringoSteps({ ...fresh, attending: 40 }).some((s) => s.id === "chairs")).toBe(false);
    const chairs = ringoSteps({ ...fresh, attending: 40, tables: 4, chairs: 32 }).find((s) => s.id === "chairs")!;
    expect(chairs.done).toBe(false);
    expect(chairs.say).toContain("Add 8 more");
  });

  it("celebrates when everything is done", () => {
    const done: RingoFacts = {
      eventDate: "2027-03-06", rsvpDeadline: "2027-02-01", sessions: [{ name: "Ceremony", startsAt: "2027-03-06T17:00", venue: "Hacienda", address: "Calle 1" }],
      site: { published: true, sections: [{ id: "hero", type: "hero", title: "x", subtitle: "", imageUrl: "/a.jpg" }] },
      guests: 50, householdsNoContact: 0, attending: 30, chairs: 40, tables: 4, messagesSent: 20, timelineItems: 5, daysToGo: 12,
    };
    const p = ringoProgress(ringoSteps(done));
    expect(p.pct).toBe(100);
    expect(ringoGreeting(p, 12)).toEqual({ mood: "party", text: "Hi! Everything I check is done. You're all set! 12 days to go." });
  });

  it("only shows a member the areas they can edit", () => {
    const mine = stepsFor(ringoSteps(fresh), (a) => a === "guests");
    expect(mine.map((s) => s.id)).toEqual(["guests", "contacts"]);
  });
});

describe("Ringo and duplicates", () => {
  it("asks to review duplicates only when there are some", () => {
    expect(ringoSteps({ ...fresh }).some((s) => s.id === "duplicates")).toBe(false);
    const step = ringoSteps({ ...fresh, duplicates: 2 }).find((s) => s.id === "duplicates")!;
    expect(step.say).toContain("2 guests look like they were added twice");
    expect(step.path).toBe("/guests");
  });
});

describe("Ringo and the budget", () => {
  it("suggests a budget only to members who can see it, and nags about overdue payments", () => {
    expect(ringoSteps({ ...fresh }).some((s) => s.area === "budget")).toBe(false);
    const steps = ringoSteps({ ...fresh, budget: { set: false, vendors: 0, overduePayments: 2 } });
    expect(steps.find((s) => s.id === "budget")).toMatchObject({ done: false, optional: true });
    expect(steps.find((s) => s.id === "payments")!.say).toContain("2 vendor payments");
    expect(ringoSteps({ ...fresh, budget: { set: true, vendors: 0, overduePayments: 0 } }).find((s) => s.id === "budget")!.done).toBe(true);
  });
});
