import { describe, expect, it } from "vitest";
import { distance, findDuplicates, pairKey, type DupGuest } from "@/lib/guests/duplicates";

let n = 0;
const g = (first: string, last: string | null, household = `h${++n}`, extra: Partial<DupGuest> = {}): DupGuest =>
  ({ id: `g${++n}`, household_id: household, first_name: first, last_name: last, email: null, phone: null, ...extra });

describe("duplicate guests", () => {
  it("measures typos", () => {
    expect(distance("rodriguez", "rodrigez")).toBe(1);
    expect(distance("sofia morales", "sofia morales")).toBe(0);
    expect(distance("abc", "xyzxyz", 2)).toBe(3);
  });

  it("finds the same person added twice, ignoring case and accents", () => {
    const a = g("Lucía", "Morales"), b = g("lucia", "MORALES");
    expect(findDuplicates([a, b])).toEqual([{ a: a.id < b.id ? a.id : b.id, b: a.id < b.id ? b.id : a.id, reason: "same_name" }]);
  });

  it("finds a typo in the last name and swapped names", () => {
    expect(findDuplicates([g("Mateo", "Rivera"), g("Mateo", "Riviera")])[0].reason).toBe("similar_name");
    expect(findDuplicates([g("Sofia", "Morales"), g("Morales", "Sofia")])[0].reason).toBe("swapped_name");
  });

  it("finds the same email or phone across invitations, not within one", () => {
    expect(findDuplicates([g("Ana", "Ruiz", "h1", { email: "ana@x.com" }), g("Anita", null, "h2", { email: "ANA@x.com" })])[0].reason).toBe("same_email");
    expect(findDuplicates([g("Ana", "Ruiz", "hx", { phone: "+525512345678" }), g("Leo", "Ruiz", "hx", { phone: "+525512345678" })])).toEqual([]);
  });

  it("skips placeholders, short names and people without a last name", () => {
    const guests = [g("Guest", "Rodriguez", "h1"), g("Guest", "Rodriguez", "h1"), g("Guest", "Rodriguez", "h2"), g("Ana", "Paz"), g("Ana", "Pas"), g("Leo", null), g("Leo", null)];
    expect(findDuplicates(guests)).toEqual([]);
  });

  it("leaves out pairs marked as not a duplicate", () => {
    const a = g("Daniel", "Cohen"), b = g("Daniel", "Cohen");
    expect(findDuplicates([a, b], new Set([pairKey(b.id, a.id)]))).toEqual([]);
  });
});
