import { describe, expect, it } from "vitest";
import { suggestSeating, type SuggestGuest, type SuggestTable } from "@/lib/seating/suggest";

const g = (id: string, householdId: string, side: string | null = null, extra: Partial<SuggestGuest> = {}): SuggestGuest =>
  ({ id, householdId, side, tags: [], needs: [], ...extra });
const t = (id: string, capacity: number, x = 0, y = 0): SuggestTable => ({ id, label: id, capacity, x, y });

describe("suggestSeating", () => {
  it("keeps households together and seats everyone when there is room", () => {
    const guests = [g("a1", "A"), g("a2", "A"), g("a3", "A"), g("b1", "B"), g("b2", "B")];
    const r = suggestSeating({ tables: [t("T1", 4), t("T2", 4)], guests, seated: [], rules: [] });
    expect(r.placed).toHaveLength(5);
    const tableOf = Object.fromEntries(r.placed.map((p) => [p.guestId, p.tableId]));
    expect(new Set([tableOf.a1, tableOf.a2, tableOf.a3]).size).toBe(1);
    expect(tableOf.b1).toBe(tableOf.b2);
    expect(r.issues).toEqual([]);
  });

  it("puts each side at its own tables", () => {
    const guests = [g("b1", "B1", "bride"), g("g1", "G1", "groom"), g("b2", "B2", "bride"), g("g2", "G2", "groom")];
    const r = suggestSeating({ tables: [t("T1", 2), t("T2", 2)], guests, seated: [], rules: [] });
    const tableOf = Object.fromEntries(r.placed.map((p) => [p.guestId, p.tableId]));
    expect(tableOf.b1).toBe(tableOf.b2);
    expect(tableOf.g1).toBe(tableOf.g2);
    expect(tableOf.b1).not.toBe(tableOf.g1);
  });

  it("honours keep-apart rules", () => {
    const guests = [g("x", "X"), g("y", "Y")];
    const r = suggestSeating({ tables: [t("T1", 10), t("T2", 10)], guests, seated: [], rules: [{ kind: "apart", a: "x", b: "y" }] });
    const tableOf = Object.fromEntries(r.placed.map((p) => [p.guestId, p.tableId]));
    expect(tableOf.x).not.toBe(tableOf.y);
  });

  it("joins together-rules into one group", () => {
    const guests = [g("x", "X"), g("y", "Y"), g("z", "Z"), g("w", "W")];
    const r = suggestSeating({ tables: [t("T1", 2), t("T2", 2)], guests, seated: [], rules: [{ kind: "together", a: "x", b: "w" }] });
    const tableOf = Object.fromEntries(r.placed.map((p) => [p.guestId, p.tableId]));
    expect(tableOf.x).toBe(tableOf.w);
  });

  it("keeps existing seats and reports guests without room", () => {
    const guests = [g("a", "A"), g("b", "B"), g("c", "C")];
    const r = suggestSeating({ tables: [t("T1", 2)], guests, seated: [{ guestId: "a", tableId: "T1" }], rules: [] });
    expect(r.placed).toEqual([{ guestId: "b", tableId: "T1" }]);
    expect(r.issues).toEqual([{ kind: "no_room", guestIds: ["c"] }]);
  });

  it("splits a household only when it fits nowhere whole", () => {
    const guests = [g("a1", "A"), g("a2", "A"), g("a3", "A")];
    const r = suggestSeating({ tables: [t("T1", 2), t("T2", 2)], guests, seated: [], rules: [] });
    expect(r.placed).toHaveLength(3);
    expect(r.issues[0].kind).toBe("split");
  });

  it("seats guests who need an exit near one", () => {
    const guests = [g("x", "X", null, { needs: ["wheelchair"] }), g("y", "Y")];
    const tables = [t("T1", 1, 0, 0), t("T2", 1, 1000, 0)];
    const r = suggestSeating({ tables, guests, seated: [], rules: [], exits: [{ x: 1100, y: 0 }] });
    expect(r.placed.find((p) => p.guestId === "x")?.tableId).toBe("T2");
  });
});
