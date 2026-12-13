import { describe, expect, it } from "vitest";
import { householdsWithoutContact } from "@/lib/guests/contact";

describe("invitations without contact", () => {
  it("counts invitations where nobody has an email or phone, not people", () => {
    const g = (household_id: string, email: string | null = null, phone: string | null = null) => ({ household_id, email, phone });
    expect(householdsWithoutContact([g("a", "x@y.com"), g("a"), g("a"), g("b", null, "+1555"), g("b")])).toBe(0);
    expect(householdsWithoutContact([g("a", "x@y.com"), g("c"), g("c"), g("d", "")])).toBe(2);
  });
});
