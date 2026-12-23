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
  "EB Garamond": { spec: "EB+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400", kind: "serif" },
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
  "Gilda Display": { spec: "Gilda+Display", kind: "serif" },
  "IM Fell English": { spec: "IM+Fell+English:ital@0;1", kind: "serif" },
  "Yeseva One": { spec: "Yeseva+One", kind: "display" },
  "Tenor Sans": { spec: "Tenor+Sans", kind: "sans" },
  Quicksand: { spec: "Quicksand:wght@400;500;600", kind: "sans" },
  Mulish: { spec: "Mulish:wght@300;400;500;600", kind: "sans" },
  "Nunito Sans": { spec: "Nunito+Sans:wght@300;400;600", kind: "sans" },
  "IM Fell English SC": { spec: "IM+Fell+English+SC", kind: "display" },
  "Playfair Display SC": { spec: "Playfair+Display+SC:ital,wght@0,400;0,700;1,400", kind: "display" },
  "Cormorant SC": { spec: "Cormorant+SC:wght@400;500;600", kind: "display" },
  Allura: { spec: "Allura", kind: "script" },
  "Alex Brush": { spec: "Alex+Brush", kind: "script" },
  Tangerine: { spec: "Tangerine:wght@400;700", kind: "script" },
  Italianno: { spec: "Italianno", kind: "script" },
  Sacramento: { spec: "Sacramento", kind: "script" },
} as const satisfies Record<string, { spec: string; kind: "serif" | "sans" | "display" | "script" }>;

export type FontName = keyof typeof FONTS;
export const FONT_NAMES = Object.keys(FONTS) as FontName[];
export const BODY_FONTS = FONT_NAMES.filter((f) => FONTS[f].kind === "sans" || FONTS[f].kind === "serif");

const fallback = (f: FontName) => (FONTS[f].kind === "sans" ? "system-ui, sans-serif" : FONTS[f].kind === "script" ? "cursive" : "Georgia, serif");
/** Fonts whose "&" we replace with our own glyph (an @font-face in app/globals.css limited to U+0026). */
const AMPERSAND_OVERRIDE: Partial<Record<FontName, string>> = { "EB Garamond": "EB Garamond Ampersand" };
/** The font's CSS family name(s), without generic fallbacks. */
export const fontFamilies = (f: FontName) => (AMPERSAND_OVERRIDE[f] ? `'${AMPERSAND_OVERRIDE[f]}', '${f}'` : `'${f}'`);
export const fontStack = (f: FontName) => `${fontFamilies(f)}, ${fallback(f)}`;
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

export type TemplateId = "canvas" | "editorial" | "garden" | "minimal" | "golden" | "midnight" | "riviera" | "vintage" | "boho" | "romantic" | "tropical" | "ginkgo";

export interface Template {
  id: TemplateId;
  name: string;
  tagline: string;
  /** Short mood words shown in the gallery. */
  mood: string;
  headingFont: FontName;
  bodyFont: FontName;
  overlay: number;
  /** Fixed decorative face for flourishes (script "&", small-caps eyebrows). Not user-editable. */
  accentFont?: FontName;
  palettes: { name: string; palette: Palette }[];
}

export const TEMPLATES: Record<TemplateId, Template> = {
  /** No theme of its own: plain type and colors, so the couple builds the look from blocks. */
  canvas: {
    id: "canvas",
    name: "Blank canvas",
    tagline: "Start from scratch and build it block by block",
    mood: "Your own · Clean · From scratch",
    headingFont: "Cormorant Garamond",
    bodyFont: "Jost",
    overlay: 30,
    palettes: [
      { name: "Terracotta", palette: { bg: "#f8f5f0", fg: "#1f1a17", accent: "#a5381f", muted: "#efe8de" } },
      { name: "Ink", palette: { bg: "#ffffff", fg: "#121212", accent: "#121212", muted: "#f3f2ef" } },
      { name: "Sage", palette: { bg: "#f6f6f0", fg: "#26302a", accent: "#5f7a5a", muted: "#e7eadf" } },
      { name: "Night", palette: { bg: "#151515", fg: "#f2eee8", accent: "#c9a46a", muted: "#201f1d" } },
    ],
  },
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
  riviera: {
    id: "riviera",
    name: "Riviera",
    tagline: "Lemons, painted tiles and la dolce vita",
    mood: "Mediterranean · Sunny · Tiled",
    headingFont: "Gilda Display",
    bodyFont: "Karla",
    accentFont: "Italianno",
    overlay: 0,
    palettes: [
      { name: "Amalfi", palette: { bg: "#fbf8f1", fg: "#16305a", accent: "#1f4fa0", muted: "#f8eecb" } },
      { name: "Positano", palette: { bg: "#fcf6ee", fg: "#3d2417", accent: "#c95530", muted: "#f6e2cb" } },
      { name: "Capri", palette: { bg: "#f6fafb", fg: "#0d3a4d", accent: "#13829a", muted: "#dcedf1" } },
      { name: "Limoncello", palette: { bg: "#fffcee", fg: "#2b3818", accent: "#5c7a24", muted: "#f8eda8" } },
    ],
  },
  vintage: {
    id: "vintage",
    name: "Heirloom",
    tagline: "Letterpress, ornaments and an oval portrait",
    mood: "Vintage · Classic · Ornate",
    headingFont: "IM Fell English",
    bodyFont: "EB Garamond",
    accentFont: "IM Fell English SC",
    overlay: 0,
    palettes: [
      { name: "Parchment", palette: { bg: "#f5eddd", fg: "#2f2419", accent: "#8b3a2b", muted: "#e9dcc3" } },
      { name: "Sepia", palette: { bg: "#f3ece1", fg: "#3a2c1f", accent: "#7d5d38", muted: "#e5d9c5" } },
      { name: "Ink & sage", palette: { bg: "#f1f1e8", fg: "#23291f", accent: "#4f6446", muted: "#e1e4d4" } },
      { name: "Navy letterpress", palette: { bg: "#f4f0e7", fg: "#1c2541", accent: "#2f4b7e", muted: "#e4dfd0" } },
    ],
  },
  boho: {
    id: "boho",
    name: "Desert Boho",
    tagline: "Terracotta arches, rainbows and pampas",
    mood: "Boho · Earthy · Sun-baked",
    headingFont: "Yeseva One",
    bodyFont: "Quicksand",
    accentFont: "Sacramento",
    overlay: 15,
    palettes: [
      { name: "Terracotta", palette: { bg: "#f7eee3", fg: "#4a2a1c", accent: "#c0643f", muted: "#eedcc7" } },
      { name: "Sand dune", palette: { bg: "#f6f0e7", fg: "#3d3226", accent: "#a87f55", muted: "#e9dcc9" } },
      { name: "Desert sage", palette: { bg: "#f2efe5", fg: "#33372b", accent: "#7f9160", muted: "#e2e2cf" } },
      { name: "Rust & clay", palette: { bg: "#f4e8de", fg: "#3b1f17", accent: "#9c3d22", muted: "#e9d0bf" } },
    ],
  },
  romantic: {
    id: "romantic",
    name: "Rosé",
    tagline: "Blush tones, flowing script, soft florals",
    mood: "Romantic · Soft · Modern",
    headingFont: "Playfair Display",
    bodyFont: "Mulish",
    accentFont: "Allura",
    overlay: 0,
    palettes: [
      { name: "Blush", palette: { bg: "#fcf5f3", fg: "#4b2e33", accent: "#c4848d", muted: "#f6e3e0" } },
      { name: "Champagne", palette: { bg: "#fbf7f1", fg: "#3f3127", accent: "#b48f5e", muted: "#f2e8da" } },
      { name: "Mauve", palette: { bg: "#f8f2f4", fg: "#3d2a36", accent: "#9a6884", muted: "#ecdee5" } },
      { name: "Peony", palette: { bg: "#fdf5f6", fg: "#46212c", accent: "#cf6683", muted: "#f9e0e6" } },
    ],
  },
  tropical: {
    id: "tropical",
    name: "Paradise",
    tagline: "Palm shadows, sea glass and ocean air",
    mood: "Tropical · Beach · Breezy",
    headingFont: "Tenor Sans",
    bodyFont: "Nunito Sans",
    accentFont: "Tangerine",
    overlay: 30,
    palettes: [
      { name: "Sea glass", palette: { bg: "#f3f8f5", fg: "#12352f", accent: "#2b8a74", muted: "#dcefe6" } },
      { name: "Lagoon", palette: { bg: "#f2f8fa", fg: "#0f3140", accent: "#1a87a3", muted: "#d8ecf2" } },
      { name: "Coral reef", palette: { bg: "#fdf8f3", fg: "#2b2a26", accent: "#dc6b52", muted: "#f5e6d8" } },
      { name: "Jungle night", palette: { bg: "#0f2a23", fg: "#eaf2ea", accent: "#e6b567", muted: "#153a30" } },
    ],
  },
  ginkgo: {
    id: "ginkgo",
    name: "Ginkgo",
    tagline: "Blind-embossed leaves on soft card stock",
    mood: "Letterpress · Botanical · Quiet",
    headingFont: "EB Garamond",
    bodyFont: "EB Garamond",
    accentFont: "Cormorant Garamond",
    overlay: 0,
    palettes: [
      { name: "Ivory & olive", palette: { bg: "#f7f1ea", fg: "#5c5a1e", accent: "#8f8a4a", muted: "#efe7da" } },
      { name: "Linen & sage", palette: { bg: "#f4f2ea", fg: "#3f4a36", accent: "#7f8d68", muted: "#e7e8da" } },
      { name: "Oat & bronze", palette: { bg: "#f6f0e6", fg: "#4a3b26", accent: "#a2814c", muted: "#ece2d1" } },
      { name: "Stone & ink", palette: { bg: "#f4f2ee", fg: "#2f3440", accent: "#848a98", muted: "#e6e4df" } },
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
    ...(s.template.accentFont ? { "--site-script": fontStack(s.template.accentFont) } : {}),
  };
}
