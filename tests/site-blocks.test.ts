import { describe, expect, it } from "vitest";
import { MAX_MENU_LINKS, menuLinks, parseSections, safeHref, videoEmbed } from "@/lib/site/schema";
import { resolveStyle, TEMPLATES } from "@/lib/site/templates";

describe("free layout blocks", () => {
  it("fills defaults for photo + text and wide banner blocks", () => {
    const [split, banner] = parseSections([
      { id: "a", type: "split", title: "Bienvenidos a Bogotá!" },
      { id: "b", type: "banner", imageUrl: "https://x/p.jpg" },
    ]);
    expect(split).toMatchObject({ type: "split", side: "left", body: "", buttonLabel: "", buttonUrl: "", imageUrl: "" });
    expect(banner).toMatchObject({ type: "banner", height: "tall", align: "center", shade: 30, title: "", mobileImageUrl: "" });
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

describe("more blocks", () => {
  it("parses the six new blocks with defaults", () => {
    const out = parseSections([
      { id: "1", type: "quote", text: "Two souls" },
      { id: "2", type: "photos", images: ["https://x/a.jpg"] },
      { id: "3", type: "cta", title: "RSVP" },
      { id: "4", type: "cards", items: [{ title: "Usaquén" }] },
      { id: "5", type: "video", url: "https://youtu.be/dQw4w9WgXcQ" },
      { id: "6", type: "story", items: [{ date: "2019", title: "We met" }] },
    ]);
    expect(out.map((s) => s.type)).toEqual(["quote", "photos", "cta", "cards", "video", "story"]);
    expect(out[1]).toMatchObject({ shape: "portrait", wide: false });
    expect(out[2]).toMatchObject({ tone: "accent", buttonLabel: "" });
    expect(out[3].type === "cards" && out[3].items[0]).toEqual({ imageUrl: "", title: "Usaquén", text: "", buttonLabel: "", buttonUrl: "", buttonColor: "", buttonFill: "" });
  });

  it("keeps a button color per block and ignores a bad one", () => {
    const [ok, bad] = parseSections([
      { id: "a", type: "banner", imageUrl: "https://x/a.jpg", buttonLabel: "Gifts", buttonUrl: "#gifts", buttonColor: "#1F4D3A" },
      { id: "b", type: "banner", buttonColor: "red" },
    ]);
    expect(ok).toMatchObject({ buttonColor: "#1F4D3A" });
    expect(bad).toMatchObject({ buttonColor: "" });
  });

  it("keeps a button fill (a color or none) and ignores a bad one", () => {
    const out = parseSections([
      { id: "a", type: "split", buttonFill: "#1f4d3a" },
      { id: "b", type: "cta", buttonFill: "transparent" },
      { id: "c", type: "banner", buttonFill: "blue" },
    ]);
    expect(out.map((s) => "buttonFill" in s && s.buttonFill)).toEqual(["#1f4d3a", "transparent", ""]);
  });

  it("a wide banner can carry a second button, empty by default", () => {
    const [plain, two] = parseSections([
      { id: "a", type: "banner", imageUrl: "https://x/a.jpg" },
      { id: "b", type: "banner", imageUrl: "https://x/b.jpg", buttonLabel: "Registry", buttonUrl: "https://a.example", button2Label: "Honeymoon", button2Url: "https://b.example" },
    ]);
    expect(plain).toMatchObject({ button2Label: "", button2Url: "" });
    expect(two).toMatchObject({ buttonUrl: "https://a.example", button2Label: "Honeymoon", button2Url: "https://b.example" });
  });

  it("caps cards at six", () => {
    expect(parseSections([{ id: "c", type: "cards", items: Array(7).fill({ title: "x" }) }])).toEqual([]);
  });

  it("turns YouTube and Vimeo links into embeds and refuses anything else", () => {
    expect(videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbed("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbed("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871");
    expect(videoEmbed("https://vimeo.com/76979871/abc123def0")).toBe("https://player.vimeo.com/video/76979871?h=abc123def0");
    expect(videoEmbed("http://youtu.be/dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbed("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbed("javascript:alert(1)")).toBeNull();
  });
});

describe("top menu", () => {
  it("lists titled blocks, free blocks included, in page order", () => {
    const links = menuLinks(parseSections([
      { id: "h", type: "hero", title: "A & B" },
      { id: "s", type: "split", title: "Bienvenidos a Bogotá!" },
      { id: "b", type: "banner", title: "We're getting\nmarried" },
      { id: "q", type: "quote", text: "Love" },
      { id: "c", type: "cards", title: "Things to do" },
      { id: "r", type: "rsvp", title: "RSVP" },
    ]));
    expect(links).toEqual([
      { id: "s", label: "Bienvenidos a Bogotá!" },
      { id: "b", label: "We're getting" },
      { id: "c", label: "Things to do" },
    ]);
  });

  it("follows the couple's choice and menu name", () => {
    const links = menuLinks(parseSections([
      { id: "s", type: "split", title: "Bienvenidos a Bogotá!", menuLabel: "Welcome" },
      { id: "b", type: "banner", title: "Hi", inMenu: false },
      { id: "p", type: "photos", inMenu: true },
      { id: "q", type: "quote", text: "x", inMenu: true, menuLabel: "Us" },
      { id: "x", type: "text", title: "Hidden", hidden: true },
      { id: "r", type: "rsvp", title: "RSVP", inMenu: true },
    ]));
    expect(links).toEqual([{ id: "s", label: "Welcome" }, { id: "p", label: "Photo row" }, { id: "q", label: "Us" }]);
  });

  it("keeps the menu short", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `t${i}`, type: "text", title: `T${i}` }));
    expect(menuLinks(parseSections(many))).toHaveLength(MAX_MENU_LINKS);
  });
});
