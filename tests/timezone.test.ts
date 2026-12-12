import { describe, expect, it } from "vitest";
import { isValidTimeZone, matchTimeZone, safeTimeZone } from "@/lib/timezone";

describe("time zones", () => {
  it("keeps valid zones", () => {
    expect(safeTimeZone("America/Bogota")).toBe("America/Bogota");
    expect(matchTimeZone("america/new_york")).toBe("America/New_York");
  });
  it("matches a typed city", () => {
    expect(matchTimeZone("bogota ")).toBe("America/Bogota");
    expect(matchTimeZone("New York")).toBe("America/New_York");
    expect(matchTimeZone("Bogotá")).toBe("America/Bogota");
  });
  it("falls back to UTC instead of throwing", () => {
    expect(isValidTimeZone("bogota ")).toBe(false);
    expect(matchTimeZone("not a place")).toBeNull();
    expect(safeTimeZone("not a place")).toBe("UTC");
    expect(safeTimeZone(null)).toBe("UTC");
    expect(() => new Date().toLocaleDateString("en-CA", { timeZone: safeTimeZone("bogota ") })).not.toThrow();
  });
});
