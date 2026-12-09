import { describe, expect, it } from "vitest";
import { setupProgress, setupSteps, type SetupFacts } from "@/lib/onboarding";

const empty: SetupFacts = { hasDate: false, hasVenue: false, sitePublished: false, guests: 0, messagesSent: 0, timelineItems: 0, tables: 0, needsSeating: true };

describe("setup guide", () => {
  it("starts with the date and points there first", () => {
    const p = setupProgress(setupSteps(empty, "/d/1"));
    expect(p.done).toBe(0);
    expect(p.total).toBe(6);
    expect(p.next?.id).toBe("date");
    expect(p.next?.href).toBe("/d/1/settings");
  });

  it("needs both date and venue for the first step", () => {
    expect(setupSteps({ ...empty, hasDate: true }, "")[0].done).toBe(false);
    expect(setupSteps({ ...empty, hasDate: true, hasVenue: true }, "")[0].done).toBe(true);
  });

  it("skips seating when the celebration doesn't need it", () => {
    expect(setupSteps({ ...empty, needsSeating: false }, "").map((s) => s.id)).not.toContain("seating");
  });

  it("is complete when everything is done", () => {
    const p = setupProgress(setupSteps({ hasDate: true, hasVenue: true, sitePublished: true, guests: 3, messagesSent: 2, timelineItems: 1, tables: 1, needsSeating: true }, ""));
    expect(p.complete).toBe(true);
    expect(p.next).toBeNull();
  });
});
