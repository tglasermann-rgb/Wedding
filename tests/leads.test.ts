import { describe, expect, it } from "vitest";
import { parseLead } from "@/lib/leads";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const today = new Date("2026-12-09T12:00:00Z");

describe("parseLead", () => {
  it("accepts a full request and normalises it", () => {
    const r = parseLead(fd({ name: "  Ana   Ruiz ", email: "Ana@Example.COM", phone: "+1 (305) 555-0100", event_type: "wedding", event_date: "2027-05-22", guest_count: "150", message: " Hola! ", source: "hero" }), today);
    expect(r).toEqual({ ok: true, lead: { name: "Ana Ruiz", email: "ana@example.com", phone: "+1 (305) 555-0100", event_type: "wedding", event_date: "2027-05-22", guest_count: 150, message: "Hola!", source: "hero" } });
  });
  it("needs only name and email", () => {
    const r = parseLead(fd({ name: "Ana", email: "ana@example.com" }), today);
    expect(r.ok && r.lead).toMatchObject({ phone: null, event_date: null, guest_count: null, message: null });
  });
  it("rejects missing name, bad email, bad phone, past date", () => {
    expect(parseLead(fd({ email: "a@b.co" }), today).ok).toBe(false);
    expect(parseLead(fd({ name: "A", email: "nope" }), today).ok).toBe(false);
    expect(parseLead(fd({ name: "A", email: "a@b.co", phone: "call me" }), today).ok).toBe(false);
    expect(parseLead(fd({ name: "A", email: "a@b.co", event_date: "2025-01-01" }), today).ok).toBe(false);
    expect(parseLead(fd({ name: "A", email: "a@b.co", event_date: "2027-02-31x" }), today).ok).toBe(false);
  });
});
