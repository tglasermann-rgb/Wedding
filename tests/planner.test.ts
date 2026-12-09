import { describe, expect, it } from "vitest";
import { daysBetween, dueDateFor, fmtTime, liveState, nowIn } from "@/lib/planner";

describe("planner", () => {
  it("formats times", () => {
    expect(fmtTime("16:00:00")).toBe("4:00 PM");
    expect(fmtTime("00:05")).toBe("12:05 AM");
    expect(fmtTime("12:30")).toBe("12:30 PM");
  });
  it("finds now and next on the day", () => {
    const items = [
      { id: "a", day: null, start_time: "15:40", end_time: "16:00" },
      { id: "b", day: null, start_time: "16:00", end_time: null },
      { id: "c", day: null, start_time: "16:30", end_time: null },
    ];
    const s = liveState(items, "2027-06-12", { day: "2027-06-12", minutes: 15 * 60 + 52 });
    expect(s.current?.item.id).toBe("a");
    expect(s.next).toEqual({ item: items[1], inMinutes: 8 });
    expect(liveState(items, "2027-06-12", { day: "2027-06-11", minutes: 900 }).next).toBeNull();
  });
  it("reads the clock in the event time zone", () => {
    expect(nowIn("America/New_York", new Date("2027-01-01T03:30:00Z"))).toEqual({ day: "2026-12-31", minutes: 22 * 60 + 30 });
  });
  it("schedules checklist dates", () => {
    expect(dueDateFor("2027-06-12", 0)).toBe("2027-06-12");
    expect(daysBetween("2027-06-01", "2027-06-12")).toBe(11);
  });
});
