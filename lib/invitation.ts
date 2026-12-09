import { z } from "zod";
import type { EventType } from "./types";
import type { FontName } from "./site/templates";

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
} as const;
export type EnvelopeId = keyof typeof ENVELOPES;

/** Inside-of-envelope liners, drawn with CSS backgrounds. `accent` is the site's accent color. */
export const LINERS = {
  gold: { label: "Gold foil" },
  dots: { label: "Polka dots" },
  stripes: { label: "Stripes" },
  confetti: { label: "Confetti" },
  botanical: { label: "Botanical" },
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
} as const;
export type SealId = keyof typeof SEALS;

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

/** CSS variables for the card, derived from the design plus the couple's color choices. */
export function cardVars(inv: ResolvedInvitation): Record<string, string> {
  const d = DESIGNS[inv.design];
  const dark = isDark(inv.cardColor);
  return {
    "--card-bg": inv.cardColor,
    "--card-ink": dark ? "#f4eee2" : "#2a2622",
    "--card-accent": inv.accentColor,
    "--card-on-accent": lum(inv.accentColor) > 0.45 ? "#1a1a1a" : "#ffffff",
    "--card-heading": `'${d.heading}', ${d.script ? "cursive" : "Georgia, serif"}`,
    "--card-body": `'${d.body}', Georgia, serif`,
    // Script fonts are for names only; dates use the body font.
    "--card-date": d.script ? `'${d.body}', Georgia, serif` : `'${d.heading}', Georgia, serif`,
    "--page-bg": dark ? `color-mix(in srgb, ${inv.cardColor} 75%, #000)` : `color-mix(in srgb, ${inv.cardColor} 82%, ${inv.accentColor})`,
  };
}

/** Fonts the invitation page needs (card design + envelope handwriting). */
export const inviteFonts = (inv: ResolvedInvitation): FontName[] => [...new Set<FontName>([DESIGNS[inv.design].heading, DESIGNS[inv.design].body, "Pinyon Script"])];

/** The words written on the envelope; {guest} becomes the household's name. */
export const envelopeWords = (text: string, guest: string | null) => text.replace(/\{guest\}/gi, guest ?? "Our dear guest").trim() || (guest ?? "You're invited");

const enumOf = <T extends Record<string, unknown>>(o: T) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]);

const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const invitationSchema = z.object({
  design: enumOf(DESIGNS).optional(),
  cardColor: hexColor.optional(),
  accentColor: hexColor.optional(),
  cardImageUrl: z.string().url().max(500).or(z.literal("")).optional(),
  envelopeText: z.string().max(80).optional(),
  envelope: enumOf(ENVELOPES).optional(),
  liner: enumOf(LINERS).optional(),
  seal: enumOf(SEALS).optional(),
  initials: z.string().max(4).optional(),
  intro: z.string().max(120).optional(),
  line: z.string().max(160).optional(),
  showPhoto: z.boolean().optional(),
  musicUrl: z.string().url().max(500).or(z.literal("")).optional(),
  musicTitle: z.string().max(80).optional(),
});
export type InvitationSettings = z.infer<typeof invitationSchema>;

export interface ResolvedInvitation {
  design: DesignId; cardColor: string; accentColor: string; cardImageUrl: string; envelopeText: string;
  envelope: EnvelopeId; liner: LinerId; seal: SealId; initials: string;
  intro: string; line: string; showPhoto: boolean; musicUrl: string; musicTitle: string;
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

export function resolveInvitation(raw: unknown, ev: { type: EventType; hosts: string | null; title: string }): ResolvedInvitation {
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
    liner: s.liner ?? "gold",
    seal: s.seal ?? "burgundy",
    initials: (s.initials ?? initialsFrom(ev.hosts || ev.title)).slice(0, 4),
    intro: s.intro ?? (ev.type === "wedding" ? "Together with their families" : ""),
    line: s.line ?? LINES[ev.type] ?? LINES.generic,
    showPhoto: s.showPhoto ?? true,
    musicUrl: s.musicUrl ?? "",
    musicTitle: s.musicTitle ?? "",
  };
}

/** CSS background for a liner, tinted with the site's accent color. */
export function linerBackground(id: LinerId, accent: string, paper: string): string {
  switch (id) {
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

/** Plain hex colors for the invitation email (email apps don't support CSS color-mix). */
export function emailColors(inv: ResolvedInvitation) {
  const dark = isDark(inv.cardColor);
  return {
    bg: dark ? mixHex(inv.cardColor, "#000000", 0.25) : mixHex(inv.cardColor, inv.accentColor, 0.12),
    fg: dark ? "#f4eee2" : "#2a2622",
    accent: inv.accentColor,
    onAccent: lum(inv.accentColor) > 0.45 ? "#1a1a1a" : "#ffffff",
  };
}
