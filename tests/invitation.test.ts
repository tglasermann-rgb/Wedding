import { stampSvg } from "@/lib/invitation-art";
import { describe, expect, it } from "vitest";
import { envelopeLayout, envelopePaper, envelopeWords, sealWax, eventWindow, icsFile, initialsFrom, invitationSchema, resolveInvitation } from "@/lib/invitation";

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
  it("uses any envelope color the couple picks", () => {
    const ev = { type: "wedding" as const, hosts: "A & B", title: "W" };
    expect(envelopePaper(resolveInvitation({ envelope: "sage" }, ev))).toMatchObject({ paper: "#d9e0d0", ink: "#33402f", dark: false });
    const light = envelopePaper(resolveInvitation({ envelope: "sage", envelopeColor: "#F7C8D0" }, ev));
    expect(light).toMatchObject({ paper: "#f7c8d0", dark: false });
    expect(light.ink).not.toBe(light.paper);
    expect(envelopePaper(resolveInvitation({ envelopeColor: "#0a2a5c" }, ev)).dark).toBe(true);
    expect(envelopePaper(resolveInvitation({ envelope: "kraft", envelopeColor: "" }, ev)).paper).toBe("#cfae84");
    expect(invitationSchema.safeParse({ envelopeColor: "red" }).success).toBe(false);
  });
  it("uses any wax seal color the couple picks", () => {
    const ev = { type: "wedding" as const, hosts: "A & B", title: "W" };
    expect(sealWax(resolveInvitation({ seal: "gold" }, ev))).toBe("#b8903c");
    expect(sealWax(resolveInvitation({ seal: "gold", sealColor: "#3366CC" }, ev))).toBe("#3366cc");
    expect(sealWax(resolveInvitation({ seal: "navy", sealColor: "" }, ev))).toBe("#23314f");
    expect(invitationSchema.safeParse({ sealColor: "blue" }).success).toBe(false);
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

describe("invitation extras", () => {
  const ev = { type: "wedding" as const, hosts: "Niki & Tom", title: "x" };
  it("puts the wedding logo on the seal by default once there is one", () => {
    expect(resolveInvitation({}, ev).sealMark).toBe("initials");
    const withLogo = resolveInvitation({}, ev, "https://x.supabase.co/logo.png");
    expect(withLogo.sealMark).toBe("logo");
    expect(withLogo.sealImageUrl).toBe("https://x.supabase.co/logo.png");
    expect(resolveInvitation({ sealMark: "heart" }, ev, "https://x.supabase.co/logo.png").sealMark).toBe("heart");
    expect(resolveInvitation({ sealImageUrl: "https://x.supabase.co/own.png" }, ev, "https://x.supabase.co/logo.png").sealImageUrl).toBe("https://x.supabase.co/own.png");
  });
  it("keeps old saved invitations looking the same", () => {
    const r = resolveInvitation({ design: "foil" }, ev);
    expect([r.shape, r.texture, r.effect, r.backdrop, r.stamp, r.envelopeFont, r.namesFont]).toEqual(["rect", "smooth", "petals", "glow", "none", "Pinyon Script", ""]);
  });
  it("rejects unknown option values", () => {
    expect(invitationSchema.safeParse({ shape: "hexagon" }).success).toBe(false);
    expect(invitationSchema.safeParse({ namesFont: "Comic Sans" }).success).toBe(false);
    expect(invitationSchema.safeParse({ shape: "arch", effect: "butterflies", namesFont: "" }).success).toBe(true);
  });
  it("draws stamps", () => {
    expect(stampSvg("none", "#b8903c")).toBe("");
    expect(stampSvg("love", "#b8903c")).toContain("<svg");
  });
});

describe("envelopeLayout", () => {
  it("keeps short names on one line at full size", () => {
    expect(envelopeLayout("The Smith family")).toEqual({ lines: ["The Smith family"], scale: 1 });
  });
  it("puts long names on two centered lines, breaking after the &", () => {
    const l = envelopeLayout("Mrs. Andrea Benhamron & Mr. Jaime Fascowich");
    expect(l.lines).toEqual(["Mrs. Andrea Benhamron &", "Mr. Jaime Fascowich"]);
    expect(l.scale).toBeLessThan(1);
    expect(l.scale).toBeGreaterThan(0.6);
  });
  it("splits a long name without a joining word evenly", () => {
    expect(envelopeLayout("Mr and Mrs Juan Pablo Blum Guzman Rodriguez").lines).toHaveLength(2);
  });
});
