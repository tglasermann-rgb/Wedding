import { describe, expect, it } from "vitest";
import { parseSections, safeUrl, SECTION_LABELS } from "@/lib/site/schema";

describe("travel section", () => {
  it("parses with defaults and keeps older sections valid", () => {
    const out = parseSections([
      { id: "h", type: "hero", title: "A & B" },
      { id: "t", type: "travel", title: "Travel & stay", hotels: [{ name: "Casa Medina" }] },
    ]);
    expect(out).toHaveLength(2);
    const t = out[1];
    expect(t.type === "travel" && t.hotels[0]).toEqual({ name: "Casa Medina", address: "", url: "", code: "", deadline: "", note: "" });
    expect(t.type === "travel" && t.gettingThere).toBe("");
    expect(SECTION_LABELS.travel).toBe("Travel & stay");
  });

  it("only links plain web URLs", () => {
    expect(safeUrl(" https://hotel.example/book?g=NT ")).toBe("https://hotel.example/book?g=NT");
    expect(safeUrl("http://x.co")).toBe("http://x.co");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("hotel.example")).toBeNull();
    expect(safeUrl("")).toBeNull();
  });
});
