import { describe, expect, it } from "vitest";
import { envelopeWords, eventWindow, icsFile, initialsFrom, resolveInvitation } from "@/lib/invitation";

describe("invitation", () => {
  it("derives initials", () => {
    expect(initialsFrom("Sofia & Mateo")).toBe("S&M");
    expect(initialsFrom("Ariana and Mark")).toBe("A&M");
    expect(initialsFrom("The Cohen family")).toBe("TC");
  });
  it("fills defaults per event type", () => {
    const r = resolveInvitation({}, { type: "wedding", hosts: "Niki & Tom", title: "Wedding" });
    expect(r).toMatchObject({ envelope: "ivory", seal: "burgundy", initials: "N&T", intro: "Together with their families" });
    expect(r.cardColor).toBe("#fbf8f2");
    expect(resolveInvitation({ design: "celestial", cardColor: "#ffffff" }, { type: "wedding", hosts: "A & B", title: "W" })).toMatchObject({ cardColor: "#ffffff", accentColor: "#d9c48a" });
    expect(envelopeWords("To dear {guest}", "The Ruiz family")).toBe("To dear The Ruiz family");
    expect(envelopeWords("{guest}", null)).toBe("Our dear guest");
    expect(resolveInvitation({ envelope: "nope" }, { type: "generic", hosts: null, title: "Party" }).envelope).toBe("ivory");
  });
  it("builds calendar windows and ics", () => {
    const w = eventWindow("2027-06-15", [{ starts_at: "2027-06-15T23:30:00Z" }])!;
    expect(w.allDay).toBe(false);
    expect(+w.end - +w.start).toBe(4 * 3600e3);
    expect(eventWindow("2027-06-15", [])!.allDay).toBe(true);
    const ics = icsFile({ uid: "x@celebrate.host", title: "A, B", ...w, location: "Miami; FL" });
    expect(ics).toContain("DTSTART:20270615T233000Z");
    expect(ics).toContain("SUMMARY:A\\, B");
    expect(ics).toContain("LOCATION:Miami\; FL");
  });
});
