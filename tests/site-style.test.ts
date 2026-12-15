import { describe, expect, it } from "vitest";
import { FONTS, paletteSchema, resolveStyle, styleSchema, styleVars, TEMPLATES } from "@/lib/site/templates";
import { buildEmailHtml, emailSafeImage } from "@/lib/messaging/email-html";
import { emailLook } from "@/lib/messaging/email-look";

describe("templates", () => {
  it("every template has valid palettes and curated fonts", () => {
    for (const t of Object.values(TEMPLATES)) {
      expect(t.palettes).toHaveLength(4);
      for (const p of t.palettes) expect(paletteSchema.safeParse(p.palette).success).toBe(true);
      for (const f of [t.headingFont, t.bodyFont, t.accentFont].filter(Boolean)) expect(FONTS[f!]).toBeDefined();
    }
  });

  it("resolves the new designs and keeps legacy ids", () => {
    for (const id of ["riviera", "vintage", "boho", "romantic", "tropical", "ginkgo"]) expect(resolveStyle(id, {}).template.id).toBe(id);
    expect(resolveStyle("classic", {}).template.id).toBe("editorial");
    expect(resolveStyle("nope", {}).template.id).toBe("editorial");
    expect(styleVars(resolveStyle("editorial", {}))["--site-script"]).toBeUndefined();
    expect(styleVars(resolveStyle("romantic", {}))["--site-script"]).toContain("Allura");
  });
});

describe("couple logo", () => {
  it("accepts https URLs and site paths, rejects anything else", () => {
    expect(styleSchema.safeParse({ logoUrl: "https://x.supabase.co/a.png" }).success).toBe(true);
    expect(styleSchema.safeParse({ logoUrl: "/clients/niki-tom/seal.png" }).success).toBe(true);
    expect(styleSchema.safeParse({ logoUrl: "" }).success).toBe(true);
    expect(styleSchema.safeParse({ logoUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(styleSchema.safeParse({ logoUrl: "//evil.example/a.png" }).success).toBe(false);
    expect(styleSchema.safeParse({ logoUrl: "http://plain.example/a.png" }).success).toBe(false);
  });

  it("defaults to no logo", () => {
    expect(resolveStyle("midnight", {}).logoUrl).toBe("");
  });

  it("keeps SVG logos out of emails", () => {
    expect(emailSafeImage("https://a/logo.svg")).toBeUndefined();
    expect(emailSafeImage("https://a/logo.SVG?v=2")).toBeUndefined();
    expect(emailSafeImage("https://a/logo.png")).toBe("https://a/logo.png");
  });

  it("styles emails like the site once there is a logo", () => {
    expect(emailLook({ theme_id: "midnight", style: {} }, "https://celebrate.host")).toEqual({});
    const look = emailLook({ theme_id: "midnight", style: { palette: { bg: "#08201a", fg: "#ece5d0", accent: "#cfae66", muted: "#0d2b23" }, logoUrl: "/clients/niki-tom/seal.png" } }, "https://celebrate.host/");
    expect(look.logoUrl).toBe("https://celebrate.host/clients/niki-tom/seal.png");
    expect(look.theme).toMatchObject({ bg: "#08201a", card: "#0d2b23", accent: "#cfae66", onAccent: "#111111", serif: true });
    const html = buildEmailHtml({ title: "Niki & Tom", bodyText: "Hi", ctaUrl: "https://x/rsvp", trackClick: (u) => u, pixelUrl: "https://x/p", ...look });
    expect(html).toContain('src="https://celebrate.host/clients/niki-tom/seal.png"');
    expect(html).toContain("background:#cfae66");
    expect(html).toContain('<meta charset="utf-8">');
  });
});
