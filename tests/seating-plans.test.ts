import { describe, expect, it } from "vitest";
import { asPlanSeats, tableLabels, tablesFor, type PlanSeat } from "@/lib/seating-plans";

const seat = (guest_id: string, label: string, session_id: string | null): PlanSeat => ({ guest_id, table: { label }, layout: { session_id } });
const names = new Map([["shabbat", "Shabbat dinner"]]);

describe("floor plans per event", () => {
  const seats = [seat("ana", "Table 3", null), seat("ana", "Table 1", "shabbat"), seat("leo", "Table 5", null), seat("eva", "Table 2", "shabbat")];

  it("labels the main table first, then each event's table", () => {
    const m = tableLabels(seats, names);
    expect(m.get("ana")).toBe("Table 3 · Shabbat dinner: Table 1");
    expect(m.get("leo")).toBe("Table 5");
    expect(m.get("eva")).toBe("Shabbat dinner: Table 2");
  });

  it("uses an event's own plan when it has one", () => {
    const m = tablesFor(seats, "shabbat");
    expect(m.get("ana")).toBe("Table 1");
    expect(m.has("leo")).toBe(false);
  });

  it("falls back to the main plan for an event without its own plan, and for the general check-in", () => {
    expect(tablesFor(seats, "welcome").get("ana")).toBe("Table 3");
    expect(tablesFor(seats, null).get("leo")).toBe("Table 5");
    expect(tablesFor(seats, null).has("eva")).toBe(false);
  });

  it("normalises embedded rows that come back as arrays or nulls", () => {
    const rows = asPlanSeats([{ guest_id: "x", table: [{ label: "T1" }], layout: null }]);
    expect(rows[0]).toEqual({ guest_id: "x", table: { label: "T1" }, layout: null });
    expect(tablesFor(rows, null).get("x")).toBe("T1");
  });
});
