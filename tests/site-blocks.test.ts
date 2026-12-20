import { describe, expect, it } from "vitest";
import { parseSections, safeHref } from "@/lib/site/schema";
import { resolveStyle, TEMPLATES } from "@/lib/site/templates";

describe("free layout blocks", () => {
  it("fills defaults for photo + text and wide banner blocks", () => {
    const [split, banner] = parseSections([
      { id: "a", type: "split", title: "Bienvenidos a Bogotá!" },
      { id: "b", type: "banner", imageUrl: "https://x/p.jpg" },
    ]);
    expect(split).toMatchObject({ type: "split", side: "left", body: "", buttonLabel: "", buttonUrl: "", imageUrl: "" });
    expect(banner).toMatchObject({ type: "banner", height: "tall", align: "center", shade: 30, title: "" });
  });

  it("rejects bad layout options instead of guessing", () => {
    expect(parseSections([{ id: "a", type: "split", side: "middle" }])).toEqual([]);
    expect(parseSections([{ id: "b", type: "banner", shade: 99 }])).toEqual([]);
  });

  it("button links: page anchors and web links only", () => {
    expect(safeHref("#rsvp")).toBe("#rsvp");
    expect(safeHref(" https://zola.com/x ")).toBe("https://zola.com/x");
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("#a b")).toBeNull();
    expect(safeHref("//evil.example")).toBeNull();
  });
});

describe("blank canvas design", () => {
  it("is a real template with its own look", () => {
    expect(TEMPLATES.canvas.palettes).toHaveLength(4);
    expect(resolveStyle("canvas", {}).template.id).toBe("canvas");
  });
});
