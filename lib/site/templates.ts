import { z } from "zod";

/** Curated Google Fonts. `spec` is the css2 family spec (all verified against the API). */
export const FONTS = {
  "Bodoni Moda": { spec: "Bodoni+Moda:ital,wght@0,400;0,600;1,400", kind: "serif" },
  "Cormorant Garamond": { spec: "Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500", kind: "serif" },
  "Playfair Display": { spec: "Playfair+Display:ital,wght@0,400;0,600;1,400", kind: "serif" },
  Fraunces: { spec: "Fraunces:ital,wght@0,400;0,600;1,400", kind: "serif" },
  "DM Serif Display": { spec: "DM+Serif+Display:ital@0;1", kind: "serif" },
  "Instrument Serif": { spec: "Instrument+Serif:ital@0;1", kind: "serif" },
  "Libre Baskerville": { spec: "Libre+Baskerville:ital,wght@0,400;0,700;1,400", kind: "serif" },
  "EB Garamond": { spec: "EB+Garamond:ital,wght@0,400;0,500;1,400", kind: "serif" },
  Lora: { spec: "Lora:ital,wght@0,400;0,500;1,400", kind: "serif" },
  Italiana: { spec: "Italiana", kind: "display" },
  Cinzel: { spec: "Cinzel:wght@400;600", kind: "display" },
  Marcellus: { spec: "Marcellus", kind: "display" },
  "Poiret One": { spec: "Poiret+One", kind: "display" },
  Syne: { spec: "Syne:wght@400;600;700", kind: "display" },
  "Pinyon Script": { spec: "Pinyon+Script", kind: "script" },
  "Great Vibes": { spec: "Great+Vibes", kind: "script" },
  Parisienne: { spec: "Parisienne", kind: "script" },
  Jost: { spec: "Jost:wght@300;400;500;600", kind: "sans" },
  Montserrat: { spec: "Montserrat:wght@300;400;500;600", kind: "sans" },
  Inter: { spec: "Inter:wght@300;400;500;600", kind: "sans" },
  "DM Sans": { spec: "DM+Sans:wght@400;500;600", kind: "sans" },
  Manrope: { spec: "Manrope:wght@400;500;600", kind: "sans" },
  Figtree: { spec: "Figtree:wght@400;500;600", kind: "sans" },
  "Josefin Sans": { spec: "Josefin+Sans:wght@300;400;600", kind: "sans" },
  Karla: { spec: "Karla:wght@400;500;600", kind: "sans" },
} as const satisfies Record<string, { spec: string; kind: "serif" | "sans" | "display" | "script" }>;

export type FontName = keyof typeof FONTS;
export const FONT_NAMES = Object.keys(FONTS) as FontName[];
export const BODY_FONTS = FONT_NAMES.filter((f) => FONTS[f].kind === "sans" || FONTS[f].kind === "serif");

const fallback = (f: FontName) => (FONTS[f].kind === "sans" ? "system-ui, sans-serif" : FONTS[f].kind === "script" ? "cursive" : "Georgia, serif");
export const fontStack = (f: FontName) => `'${f}', ${fallback(f)}`;
export const fontsHref = (fonts: FontName[]) =>
  `https://fonts.googleapis.com/css2?${[...new Set(fonts)].map((f) => `family=${FONTS[f].spec}`).join("&")}&display=swap`;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const paletteSchema = z.object({ bg: hex, fg: hex, accent: hex, muted: hex });
export type Palette = z.infer<typeof paletteSchema>;

const fontName = z.enum(FONT_NAMES as [FontName, ...FontName[]]);
export const styleSchema = z.object({
  palette: paletteSchema.optional(),
  headingFont: fontName.optional(),
  bodyFont: fontName.optional(),
  /** Hero image treatment overlay strength 0–80 (%). */
  overlay: z.number().int().min(0).max(80).optional(),
  /** The couple's logo or monogram (an uploaded image URL, or a path on this site). "" = none. */
  logoUrl: z.string().max(2000).regex(/^(https:\/\/|\/(?!\/))/, "Logo must be an https URL or a site path").or(z.literal("")).optional(),
});
export type SiteStyle = z.infer<typeof styleSchema>;

export type TemplateId = "editorial" | "garden" | "minimal" | "golden" | "midnight";

export interface Template {
  id: TemplateId;
  name: string;
  tagline: string;
  /** Short mood words shown in the gallery. */
  mood: string;
  headingFont: FontName;
  bodyFont: FontName;
  overlay: number;
  palettes: { name: string; palette: Palette }[];
}

export const TEMPLATES: Record<TemplateId, Template> = {
  editorial: {
    id: "editorial",
    name: "Editorial",
    tagline: "A magazine cover for your love story",
    mood: "Fashion · Bold serif · Full-bleed",
    headingFont: "Bodoni Moda",
    bodyFont: "Jost",
    overlay: 25,
    palettes: [
      { name: "Ivory ink", palette: { bg: "#f6f1ea", fg: "#1b1714", accent: "#8c6a4a", muted: "#ebe3d7" } },
      { name: "Noir", palette: { bg: "#111111", fg: "#f3efe8", accent: "#d6b98c", muted: "#1d1c1a" } },
      { name: "Bordeaux", palette: { bg: "#f7f0ec", fg: "#2a1115", accent: "#7b1e2b", muted: "#efdfd9" } },
      { name: "Riviera", palette: { bg: "#f4f2ec", fg: "#10263b", accent: "#1f5f8b", muted: "#e3e6e3" } },
    ],
  },
  garden: {
    id: "garden",
    name: "Botanica",
    tagline: "Arched portraits, leaves and soft script",
    mood: "Romantic · Botanical · Airy",
    headingFont: "Cormorant Garamond",
    bodyFont: "Lora",
    overlay: 0,
    palettes: [
      { name: "Sage", palette: { bg: "#f3f1e7", fg: "#2f3a2c", accent: "#6f8456", muted: "#e4e5d2" } },
      { name: "Blush", palette: { bg: "#fbf3ef", fg: "#4a2f2c", accent: "#c07a6e", muted: "#f3e0d8" } },
      { name: "Lavender", palette: { bg: "#f5f3f8", fg: "#352f45", accent: "#8a76a8", muted: "#e7e2ef" } },
      { name: "Olive grove", palette: { bg: "#f2efe4", fg: "#2b2a1f", accent: "#7c7a3c", muted: "#e4dfcb" } },
    ],
  },
  minimal: {
    id: "minimal",
    name: "Gallery",
    tagline: "Split-screen, big type, nothing extra",
    mood: "Modern · Minimal · Architectural",
    headingFont: "Syne",
    bodyFont: "Manrope",
    overlay: 0,
    palettes: [
      { name: "Paper", palette: { bg: "#fafaf8", fg: "#0d0d0c", accent: "#0d0d0c", muted: "#efeeea" } },
      { name: "Coral", palette: { bg: "#fbf8f5", fg: "#1a1614", accent: "#ef5a3c", muted: "#f2ebe5" } },
      { name: "Cobalt", palette: { bg: "#f6f7fb", fg: "#0c1430", accent: "#2847d8", muted: "#e7eaf4" } },
      { name: "Graphite", palette: { bg: "#18181b", fg: "#f4f4f5", accent: "#d4ff3f", muted: "#232326" } },
    ],
  },
  golden: {
    id: "golden",
    name: "Golden Hour",
    tagline: "Warm light, parallax photo, sunset glow",
    mood: "Warm · Dreamy · Cinematic",
    headingFont: "Fraunces",
    bodyFont: "DM Sans",
    overlay: 35,
    palettes: [
      { name: "Terracotta", palette: { bg: "#fbf3ea", fg: "#3d2418", accent: "#d06a3f", muted: "#f4e2d1" } },
      { name: "Desert rose", palette: { bg: "#fcf2ee", fg: "#43231f", accent: "#c4675f", muted: "#f5dfd8" } },
      { name: "Citrus", palette: { bg: "#fdf7e9", fg: "#3a2a10", accent: "#e09a1c", muted: "#f6ead0" } },
      { name: "Dusk", palette: { bg: "#f8f0f2", fg: "#2c1d33", accent: "#b25a7a", muted: "#eedde4" } },
    ],
  },
  midnight: {
    id: "midnight",
    name: "Midnight",
    tagline: "Black tie, gold Art Deco, starry night",
    mood: "Luxe · Dark · Glamorous",
    headingFont: "Cinzel",
    bodyFont: "Montserrat",
    overlay: 55,
    palettes: [
      { name: "Gold leaf", palette: { bg: "#0e1320", fg: "#efe6d2", accent: "#c9a45c", muted: "#161d2e" } },
      { name: "Emerald", palette: { bg: "#08201a", fg: "#ece5d0", accent: "#cfae66", muted: "#0d2b23" } },
      { name: "Onyx", palette: { bg: "#0b0b0c", fg: "#f2efe9", accent: "#d8c08e", muted: "#161617" } },
      { name: "Sapphire", palette: { bg: "#0b1a3a", fg: "#eef0f7", accent: "#d9b871", muted: "#112450" } },
    ],
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

/** Older theme ids from the first version of the site builder. */
const LEGACY: Record<string, TemplateId> = { classic: "editorial", modern: "minimal" };

export function getTemplate(id: string | null | undefined): Template {
  const key = (id && (LEGACY[id] ?? id)) as TemplateId;
  return TEMPLATES[key] ?? TEMPLATES.editorial;
}

export interface ResolvedStyle { template: Template; palette: Palette; headingFont: FontName; bodyFont: FontName; overlay: number; logoUrl: string }

export function resolveStyle(templateId: string | null | undefined, raw: unknown): ResolvedStyle {
  const template = getTemplate(templateId);
  const parsed = styleSchema.safeParse(raw ?? {});
  const s = parsed.success ? parsed.data : {};
  return {
    template,
    palette: s.palette ?? template.palettes[0].palette,
    headingFont: s.headingFont ?? template.headingFont,
    bodyFont: s.bodyFont ?? template.bodyFont,
    overlay: s.overlay ?? template.overlay,
    logoUrl: s.logoUrl ?? "",
  };
}

function luminance(h: string) {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
/** Readable text color on top of a given background. */
export const onColor = (h: string) => (luminance(h) > 0.45 ? "#111111" : "#ffffff");

/** CSS variables for the site root. */
export function styleVars(s: ResolvedStyle): Record<string, string> {
  return {
    "--site-bg": s.palette.bg,
    "--site-fg": s.palette.fg,
    "--site-accent": s.palette.accent,
    "--site-on-accent": onColor(s.palette.accent),
    "--site-muted": s.palette.muted,
    "--site-heading": fontStack(s.headingFont),
    "--site-body": fontStack(s.bodyFont),
    "--site-overlay": String(s.overlay / 100),
  };
}
