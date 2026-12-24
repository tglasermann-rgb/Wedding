import { z } from "zod";
import type { EventType } from "./types";
import { fontFamilies, type FontName } from "./site/templates";

/** Envelope paper colors. `ink` is the handwriting color on that paper. */
export const ENVELOPES = {
  ivory: { label: "Ivory", paper: "#f5eee2", shade: "#e7dccb", ink: "#3b3127" },
  blush: { label: "Blush", paper: "#f2dcd5", shade: "#e4c6bd", ink: "#5b3a35" },
  sage: { label: "Sage", paper: "#d9e0d0", shade: "#c5cfba", ink: "#33402f" },
  sky: { label: "Dusty blue", paper: "#d5dfe8", shade: "#bfcdd9", ink: "#2b3a4c" },
  kraft: { label: "Kraft", paper: "#cfae84", shade: "#bb986c", ink: "#3a2a1a" },
  silver: { label: "Silver", paper: "#dcdcdf", shade: "#c6c6cb", ink: "#36363c" },
  midnight: { label: "Midnight", paper: "#1f2538", shade: "#161b2b", ink: "#efe6d2" },
  black: { label: "Black", paper: "#1c1c1e", shade: "#111113", ink: "#e9dcc0" },
  white: { label: "Pure white", paper: "#fbfbf9", shade: "#ececea", ink: "#2c2c2c" },
  champagne: { label: "Champagne", paper: "#ecdcbc", shade: "#dccaa4", ink: "#4a3a22" },
  lavender: { label: "Lavender", paper: "#ddd5e8", shade: "#cbc0db", ink: "#3c3250" },
  terracotta: { label: "Terracotta", paper: "#c9876a", shade: "#b67455", ink: "#fbf1e6" },
  emerald: { label: "Emerald", paper: "#1f4a3c", shade: "#163a2f", ink: "#efe2c4" },
  burgundy: { label: "Burgundy", paper: "#5e1a26", shade: "#4a121d", ink: "#f1dfc8" },
} as const;
export type EnvelopeId = keyof typeof ENVELOPES;

/** Inside-of-envelope liners, drawn with CSS backgrounds. `accent` is the site's accent color. */
export const LINERS = {
  gold: { label: "Gold foil" },
  dots: { label: "Polka dots" },
  stripes: { label: "Stripes" },
  confetti: { label: "Confetti" },
  botanical: { label: "Botanical" },
  marble: { label: "Marble" },
  watercolor: { label: "Watercolor" },
  stars: { label: "Starry" },
  gingham: { label: "Gingham" },
  monogram: { label: "Your initials" },
  photo: { label: "Your photo" },
  plain: { label: "Solid color" },
} as const;
export type LinerId = keyof typeof LINERS;

export const SEALS = {
  burgundy: { label: "Burgundy", wax: "#7c1f2c" },
  gold: { label: "Gold", wax: "#b8903c" },
  navy: { label: "Navy", wax: "#23314f" },
  forest: { label: "Forest", wax: "#2f4a36" },
  rose: { label: "Rose", wax: "#c7857f" },
  black: { label: "Black", wax: "#26262a" },
  emerald: { label: "Emerald", wax: "#1f5c45" },
  plum: { label: "Plum", wax: "#5a2a5c" },
  blush: { label: "Blush", wax: "#e2a9a4" },
  copper: { label: "Copper", wax: "#a8592f" },
  silver: { label: "Silver", wax: "#9a9ca3" },
  pearl: { label: "Pearl", wax: "#e9e4da" },
} as const;
export type SealId = keyof typeof SEALS;

/** What is pressed into the wax. "logo" uses the couple's logo (uploaded here, or the website logo). */
export const SEAL_MARKS = {
  logo: { label: "Your logo" },
  initials: { label: "Initials" },
  heart: { label: "Heart" },
  floral: { label: "Flower" },
  star: { label: "Star" },
} as const;
export type SealMark = keyof typeof SEAL_MARKS;

/** Handwriting on the envelope. */
export const ENVELOPE_FONTS = ["Pinyon Script", "Great Vibes", "Parisienne", "Italiana", "Cinzel", "Cormorant Garamond"] as const satisfies readonly FontName[];

/** Postage stamp in the corner of the envelope. */
export const STAMPS = {
  none: { label: "No stamp" },
  love: { label: "Love" },
  floral: { label: "Flowers" },
  dove: { label: "Doves" },
  postmark: { label: "Postmark" },
} as const;
export type StampId = keyof typeof STAMPS;

/** Card silhouette. */
export const SHAPES = {
  rect: { label: "Classic" },
  rounded: { label: "Rounded" },
  arch: { label: "Arch" },
  scallop: { label: "Scalloped" },
  deckle: { label: "Deckled edge" },
  ticket: { label: "Ticket" },
} as const;
export type ShapeId = keyof typeof SHAPES;

/** Paper finish on the card. */
export const TEXTURES = {
  smooth: { label: "Smooth" },
  cotton: { label: "Cotton paper" },
  linen: { label: "Linen" },
  marble: { label: "Marble" },
  shimmer: { label: "Shimmer" },
  glitter: { label: "Glitter" },
} as const;
export type TextureId = keyof typeof TEXTURES;

/** Fonts the couple can pick for their names (overrides the design's). */
export const NAME_FONTS = [
  "Pinyon Script", "Great Vibes", "Parisienne", "Cormorant Garamond", "Playfair Display", "Bodoni Moda",
  "Italiana", "Cinzel", "Poiret One", "Syne", "DM Serif Display", "Instrument Serif",
] as const satisfies readonly FontName[];
const SCRIPT_FONTS: readonly string[] = ["Pinyon Script", "Great Vibes", "Parisienne"];

/** What flies once the card is out. */
export const EFFECTS = {
  petals: { label: "Rose petals" },
  confetti: { label: "Confetti" },
  gold: { label: "Gold flakes" },
  hearts: { label: "Hearts" },
  stars: { label: "Twinkling stars" },
  bubbles: { label: "Bubbles" },
  butterflies: { label: "Butterflies" },
  none: { label: "Nothing" },
} as const;
export type EffectId = keyof typeof EFFECTS;

/** Background of the page behind the envelope. */
export const BACKDROPS = {
  glow: { label: "Soft glow" },
  photo: { label: "Your photo" },
  night: { label: "Starry night" },
  sunset: { label: "Sunset" },
  garden: { label: "Garden" },
  silk: { label: "Silk" },
} as const;
export type BackdropId = keyof typeof BACKDROPS;

/** The ten card designs. Each has its own fonts, default colors and ornaments; colors can be overridden. */
export const DESIGNS = {
  classic: { label: "Classic Frame", heading: "Cormorant Garamond", body: "EB Garamond", bg: "#fbf8f2", accent: "#b08d57", script: false },
  botanical: { label: "Botanica", heading: "Great Vibes", body: "Lora", bg: "#f6f4ec", accent: "#6f8a5b", script: true },
  deco: { label: "Gatsby", heading: "Poiret One", body: "Josefin Sans", bg: "#14171f", accent: "#c9a45c", script: false },
  modern: { label: "Modern", heading: "Syne", body: "Manrope", bg: "#ffffff", accent: "#111111", script: false },
  arch: { label: "Arch Portrait", heading: "Italiana", body: "Jost", bg: "#efe6da", accent: "#a0765a", script: false },
  photo: { label: "Full Photo", heading: "DM Serif Display", body: "Jost", bg: "#1b1714", accent: "#f1d9a7", script: false },
  watercolor: { label: "Watercolor", heading: "Parisienne", body: "Cormorant Garamond", bg: "#fffaf6", accent: "#c98aa0", script: true },
  foil: { label: "Gold Foil", heading: "Cinzel", body: "Cormorant Garamond", bg: "#fbf7ee", accent: "#b8903c", script: false },
  romance: { label: "Romance", heading: "Pinyon Script", body: "Playfair Display", bg: "#fbefec", accent: "#b5525f", script: true },
  celestial: { label: "Celestial", heading: "Marcellus", body: "Josefin Sans", bg: "#0f1730", accent: "#d9c48a", script: false },
} as const satisfies Record<string, { label: string; heading: FontName; body: FontName; bg: string; accent: string; script: boolean }>;
export type DesignId = keyof typeof DESIGNS;
export const DESIGN_IDS = Object.keys(DESIGNS) as DesignId[];

/** Ready-made card colors shown as swatches in the editor. */
export const CARD_COLORS = ["#ffffff", "#fbf8f2", "#f3ece0", "#efe6da", "#f6f4ec", "#fbefec", "#eef1f6", "#e6ece4", "#1b1714", "#14171f", "#0f1730", "#2d1f2b"];
export const ACCENT_COLORS = ["#b8903c", "#c9a45c", "#b08d57", "#a0765a", "#6f8a5b", "#b5525f", "#c98aa0", "#4f6d8f", "#111111", "#f1d9a7"];

function lum(h: string) {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export const isDark = (hex: string) => lum(hex) < 0.18;
/** Near-black or white, whichever reads better on `hex` (WCAG contrast). */
export function onColor(hex: string) {
  const l = lum(hex);
  return (l + 0.05) / (lum("#1a1a1a") + 0.05) >= 1.05 / (l + 0.05) ? "#1a1a1a" : "#ffffff";
}

/** CSS variables for the card, derived from the design plus the couple's color choices. */
export function cardVars(inv: ResolvedInvitation): Record<string, string> {
  const d = DESIGNS[inv.design];
  const dark = isDark(inv.cardColor);
  const names = inv.namesFont || d.heading;
  const namesScript = inv.namesFont ? SCRIPT_FONTS.includes(inv.namesFont) : d.script;
  return {
    "--card-bg": inv.cardColor,
    "--card-ink": dark ? "#f4eee2" : "#2a2622",
    "--card-accent": inv.accentColor,
    "--card-on-accent": lum(inv.accentColor) > 0.45 ? "#1a1a1a" : "#ffffff",
    "--card-heading": `${fontFamilies(d.heading)}, ${d.script ? "cursive" : "Georgia, serif"}`,
    "--card-names": `${fontFamilies(names)}, ${namesScript ? "cursive" : "Georgia, serif"}`,
    "--env-font": `${fontFamilies(inv.envelopeFont)}, ${SCRIPT_FONTS.includes(inv.envelopeFont) ? "cursive" : "Georgia, serif"}`,
    "--card-body": `${fontFamilies(d.body)}, Georgia, serif`,
    // Script fonts are for names only; dates use the body font.
    "--card-date": d.script ? `${fontFamilies(d.body)}, Georgia, serif` : `${fontFamilies(d.heading)}, Georgia, serif`,
    "--page-bg": dark ? `color-mix(in srgb, ${inv.cardColor} 75%, #000)` : `color-mix(in srgb, ${inv.cardColor} 82%, ${inv.accentColor})`,
  };
}

/** Fonts the invitation page needs (card design + envelope handwriting). */
export const inviteFonts = (inv: ResolvedInvitation): FontName[] =>
  [...new Set<FontName>([DESIGNS[inv.design].heading, DESIGNS[inv.design].body, inv.envelopeFont, ...(inv.namesFont ? [inv.namesFont] : [])])];

/** The words written on the envelope; {guest} becomes the household's name. */
export const envelopeWords = (text: string, guest: string | null) => text.replace(/\{guest\}/gi, guest ?? "Our dear guest").trim() || (guest ?? "You're invited");

/**
 * How the name sits on the envelope, below the seal: one line when it fits, otherwise two balanced lines
 * (broken after "&", "and" or "y" when there is one), and a size that fits the envelope's width.
 * `scale` is relative to the full size (80px on the 1000px-wide envelope image, 7cqi on the page).
 */
export function envelopeLayout(words: string): { lines: string[]; scale: number } {
  const text = words.replace(/\s+/g, " ").trim();
  // Script fonts are about 0.45em wide per character; leave room for the stamp in the corner.
  const fit = (s: string, max: number) => Math.min(max, 1 / (Math.max(s.length, 1) * 0.45 / 10));
  const one = fit(text, 1);
  if (one >= 0.7 || !text.includes(" ")) return { lines: [text], scale: Math.max(one, 0.45) };
  const parts = text.split(" ");
  let best: string[] = [text], bestScore = Infinity;
  for (let i = 1; i < parts.length; i++) {
    const a = parts.slice(0, i).join(" "), b = parts.slice(i).join(" ");
    // Prefer breaking right after a joining word ("&", "and", "y"), then the most even split.
    const joint = /^(&|and|y|e)$/i.test(parts[i - 1]) ? 0 : 8;
    const score = Math.max(a.length, b.length) + joint;
    if (score < bestScore) { bestScore = score; best = [a, b]; }
  }
  return { lines: best, scale: Math.max(fit(best.reduce((x, y) => (y.length > x.length ? y : x)), 0.76), 0.4) };
}

const enumOf = <T extends Record<string, unknown>>(o: T) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]);

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const invitationSchema = z.object({
  design: enumOf(DESIGNS).optional(),
  cardColor: hexColor.optional(),
  accentColor: hexColor.optional(),
  cardImageUrl: z.string().url().max(500).or(z.literal("")).optional(),
  envelopeText: z.string().max(80).optional(),
  envelope: enumOf(ENVELOPES).optional(),
  /** Any paper color the couple picked; overrides `envelope` when set ("" = use the preset). */
  envelopeColor: hexColor.or(z.literal("")).optional(),
  liner: enumOf(LINERS).optional(),
  seal: enumOf(SEALS).optional(),
  /** Any wax color the couple picked; overrides `seal` when set ("" = use the preset). */
  sealColor: hexColor.or(z.literal("")).optional(),
  initials: z.string().max(4).optional(),
  intro: z.string().max(120).optional(),
  line: z.string().max(160).optional(),
  showPhoto: z.boolean().optional(),
  musicUrl: z.string().url().max(500).or(z.literal("")).optional(),
  musicTitle: z.string().max(80).optional(),
  sealMark: enumOf(SEAL_MARKS).optional(),
  sealImageUrl: z.string().url().max(500).or(z.literal("")).optional(),
  envelopeFont: z.enum(ENVELOPE_FONTS).optional(),
  stamp: enumOf(STAMPS).optional(),
  shape: enumOf(SHAPES).optional(),
  texture: enumOf(TEXTURES).optional(),
  namesFont: z.enum(NAME_FONTS).or(z.literal("")).optional(),
  effect: enumOf(EFFECTS).optional(),
  backdrop: enumOf(BACKDROPS).optional(),
});
export type InvitationSettings = z.infer<typeof invitationSchema>;

export interface ResolvedInvitation {
  design: DesignId; cardColor: string; accentColor: string; cardImageUrl: string; envelopeText: string;
  envelope: EnvelopeId; envelopeColor: string; liner: LinerId; seal: SealId; sealColor: string; initials: string;
  intro: string; line: string; showPhoto: boolean; musicUrl: string; musicTitle: string;
  sealMark: SealMark; /** Image pressed into the seal when sealMark is "logo" ("" = none available). */
  sealImageUrl: string; envelopeFont: FontName; stamp: StampId;
  shape: ShapeId; texture: TextureId; namesFont: FontName | ""; effect: EffectId; backdrop: BackdropId;
}

const LINES: Record<EventType, string> = {
  wedding: "request the pleasure of your company at their wedding",
  bar_mitzvah: "invite you to celebrate the Bar Mitzvah",
  bat_mitzvah: "invite you to celebrate the Bat Mitzvah",
  brit_milah: "invite you to join the Brit Milah",
  quinceanera: "invite you to celebrate her Quinceañera",
  generic: "invite you to celebrate with them",
};

/** "Sofia & Mateo" → "S&M"; "The Cohen family" → "TC". */
export function initialsFrom(hosts: string) {
  const parts = hosts.split(/\s*(?:&|\+|\band\b|\by\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}&${parts[1][0]}`.toUpperCase();
  return hosts.split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

export function resolveInvitation(raw: unknown, ev: { type: EventType; hosts: string | null; title: string }, siteLogoUrl = ""): ResolvedInvitation {
  const parsed = invitationSchema.safeParse(raw ?? {});
  const s = parsed.success ? parsed.data : {};
  const design = s.design ?? (ev.type === "bar_mitzvah" || ev.type === "bat_mitzvah" ? "deco" : ev.type === "quinceanera" ? "romance" : "classic");
  return {
    design,
    cardColor: s.cardColor ?? DESIGNS[design].bg,
    accentColor: s.accentColor ?? DESIGNS[design].accent,
    cardImageUrl: s.cardImageUrl ?? "",
    envelopeText: s.envelopeText ?? "{guest}",
    envelope: s.envelope ?? "ivory",
    envelopeColor: s.envelopeColor ?? "",
    liner: s.liner ?? "gold",
    seal: s.seal ?? "burgundy",
    sealColor: s.sealColor ?? "",
    initials: (s.initials ?? initialsFrom(ev.hosts || ev.title)).slice(0, 4),
    intro: s.intro ?? (ev.type === "wedding" ? "Together with their families" : ""),
    line: s.line ?? LINES[ev.type] ?? LINES.generic,
    showPhoto: s.showPhoto ?? true,
    musicUrl: s.musicUrl ?? "",
    musicTitle: s.musicTitle ?? "",
    // The wedding logo goes on the seal by default once there is one.
    sealMark: s.sealMark ?? (s.sealImageUrl || siteLogoUrl ? "logo" : "initials"),
    sealImageUrl: s.sealImageUrl || siteLogoUrl,
    envelopeFont: s.envelopeFont ?? "Pinyon Script",
    stamp: s.stamp ?? "none",
    shape: s.shape ?? "rect",
    texture: s.texture ?? "smooth",
    namesFont: s.namesFont ?? "",
    effect: s.effect ?? "petals",
    backdrop: s.backdrop ?? "glow",
  };
}

/** CSS background for a liner, tinted with the site's accent color. */
export function linerBackground(id: LinerId, accent: string, paper: string, opts: { photoUrl?: string | null; initials?: string } = {}): string {
  switch (id) {
    case "marble":
      return `radial-gradient(120% 60% at 20% 10%, rgba(255,255,255,.9), transparent 60%), repeating-linear-gradient(115deg, transparent 0 38px, rgba(120,120,130,.16) 39px 40px, transparent 41px 90px), repeating-linear-gradient(62deg, transparent 0 70px, rgba(150,140,130,.14) 71px 72px, transparent 73px 130px), linear-gradient(135deg, #f4f2ef, #e4e1dc)`;
    case "watercolor":
      return `radial-gradient(40% 50% at 15% 20%, color-mix(in srgb, ${accent} 55%, transparent), transparent 70%), radial-gradient(35% 45% at 80% 30%, rgba(246,196,164,.7), transparent 70%), radial-gradient(45% 40% at 50% 90%, rgba(190,175,220,.6), transparent 70%), ${paper}`;
    case "stars":
      return `radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(2px 2px at 40% 70%, ${accent}, transparent) 0 0/60px 60px, radial-gradient(1px 1px at 10% 10%, #fff, transparent) 0 0/34px 34px, linear-gradient(160deg, #1b2346, #0c1024)`;
    case "gingham":
      return `repeating-linear-gradient(0deg, color-mix(in srgb, ${accent} 30%, transparent) 0 12px, transparent 12px 24px), repeating-linear-gradient(90deg, color-mix(in srgb, ${accent} 30%, transparent) 0 12px, transparent 12px 24px), ${paper}`;
    case "monogram": {
      const t = (opts.initials || "♥").replace(/[<>&"']/g, "");
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='90' height='70'><text x='45' y='42' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='22' fill='${accent}' fill-opacity='.55'>${t}</text></svg>`;
      return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0/90px 70px, ${paper}`;
    }
    case "photo":
      return opts.photoUrl ? `center/cover no-repeat url("${opts.photoUrl.replace(/"/g, "%22")}"), ${accent}` : accent;
    case "gold":
      return "linear-gradient(135deg,#b8893b 0%,#f3dc96 22%,#c69a45 40%,#f7e7b0 58%,#b5873a 78%,#e9cf86 100%)";
    case "dots":
      return `radial-gradient(${accent} 22%, transparent 24%) 0 0/22px 22px, radial-gradient(${accent} 22%, transparent 24%) 11px 11px/22px 22px, ${paper}`;
    case "stripes":
      return `repeating-linear-gradient(90deg, ${accent} 0 10px, ${paper} 10px 22px)`;
    case "confetti":
      return `radial-gradient(circle at 20% 30%, ${accent} 4px, transparent 5px) 0 0/60px 60px, radial-gradient(circle at 70% 60%, #e8b44c 3px, transparent 4px) 0 0/50px 50px, radial-gradient(circle at 40% 80%, #d98c8c 3px, transparent 4px) 0 0/70px 70px, ${paper}`;
    case "botanical":
      return `radial-gradient(ellipse 14px 6px at 30% 40%, ${accent} 60%, transparent 62%) 0 0/44px 44px, radial-gradient(ellipse 6px 14px at 70% 70%, ${accent} 60%, transparent 62%) 0 0/44px 44px, ${paper}`;
    default:
      return accent;
  }
}

/** Google Calendar "add event" link. */
export function googleCalendarUrl(p: { title: string; start: Date; end: Date; details?: string; location?: string; allDay?: boolean }) {
  const fmt = (d: Date) => (p.allDay ? d.toISOString().slice(0, 10).replace(/-/g, "") : d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""));
  const q = new URLSearchParams({ action: "TEMPLATE", text: p.title, dates: `${fmt(p.start)}/${fmt(p.end)}` });
  if (p.details) q.set("details", p.details);
  if (p.location) q.set("location", p.location);
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Minimal iCalendar file for Apple Calendar / Outlook. */
export function icsFile(p: { uid: string; title: string; start: Date; end: Date; details?: string; location?: string; url?: string; allDay?: boolean }) {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const dt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Celebrate//Invitation//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${p.uid}`, `DTSTAMP:${dt(new Date())}`,
    p.allDay ? `DTSTART;VALUE=DATE:${day(p.start)}` : `DTSTART:${dt(p.start)}`,
    p.allDay ? `DTEND;VALUE=DATE:${day(p.end)}` : `DTEND:${dt(p.end)}`,
    `SUMMARY:${esc(p.title)}`,
    ...(p.location ? [`LOCATION:${esc(p.location)}`] : []),
    ...(p.details ? [`DESCRIPTION:${esc(p.details)}`] : []),
    ...(p.url ? [`URL:${p.url}`] : []),
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

/** Start/end of the main event for calendar links: the first session with a time, else the event date (all day). */
export function eventWindow(eventDate: string | null, sessions: { starts_at: string | null }[]) {
  const timed = sessions.filter((s) => s.starts_at).map((s) => new Date(s.starts_at!)).sort((a, b) => +a - +b);
  if (timed.length) {
    const start = timed[0];
    const last = timed[timed.length - 1];
    const end = new Date(Math.max(+start + 4 * 3600e3, +last + 2 * 3600e3));
    return { start, end, allDay: false };
  }
  if (!eventDate) return null;
  const start = new Date(eventDate + "T00:00:00Z");
  return { start, end: new Date(+start + 86400e3), allDay: true };
}

/** Short hash of the settings, added to envelope image URLs so caches refresh after a design change. */
export function invHash(inv: ResolvedInvitation) {
  let h = 5381;
  for (const ch of JSON.stringify(inv)) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}

const mixHex = (a: string, b: string, t: number) =>
  "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

/** The wax seal's color: a preset, or any color the couple picked. */
export const sealWax = (inv: Pick<ResolvedInvitation, "seal" | "sealColor">) => inv.sealColor ? inv.sealColor.toLowerCase() : SEALS[inv.seal].wax;

/** The envelope's paper, fold shade and handwriting colors: a preset, or any color the couple picked. */
export function envelopePaper(inv: Pick<ResolvedInvitation, "envelope" | "envelopeColor">) {
  if (!inv.envelopeColor) {
    const e = ENVELOPES[inv.envelope];
    return { paper: e.paper, shade: e.shade, ink: e.ink, dark: inv.envelope === "midnight" || inv.envelope === "black" };
  }
  const paper = inv.envelopeColor.toLowerCase();
  const dark = isDark(paper);
  return {
    paper,
    shade: mixHex(paper, "#000000", dark ? 0.25 : 0.07),
    ink: dark ? mixHex(paper, "#f4ead6", 0.9) : mixHex(paper, "#000000", 0.75),
    dark,
  };
}

/** Plain hex colors for the invitation email (email apps don't support CSS color-mix). */
export function emailColors(inv: ResolvedInvitation) {
  const dark = isDark(inv.cardColor);
  return {
    bg: dark ? mixHex(inv.cardColor, "#000000", 0.25) : mixHex(inv.cardColor, inv.accentColor, 0.12),
    fg: dark ? "#f4eee2" : "#2a2622",
    accent: inv.accentColor,
    onAccent: onColor(inv.accentColor),
  };
}
