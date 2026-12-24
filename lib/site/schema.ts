import { z } from "zod";

const base = {
  id: z.string().min(1),
  hidden: z.boolean().optional(),
  /** Top menu: undefined = the block's default, true/false = the couple's choice. */
  inMenu: z.boolean().optional(),
  /** Short name in the top menu; "" = use the block's title. */
  menuLabel: z.string().max(40).optional(),
};

/** Where a block's button points: a section on the page (#id) or a web link. */
const buttonFields = {
  buttonLabel: z.string().max(80).default(""),
  buttonUrl: z.string().max(2000).default(""),
  /** The couple's own button color (#rrggbb); "" = the template's look (white on a photo). A bad value falls back to "" so it never sinks the page. */
  buttonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).catch("").default(""),
  /** The button's fill: "" = the template's look, "transparent" = outline only, or #rrggbb. Bad values fall back to "". */
  buttonFill: z.string().regex(/^(#[0-9a-fA-F]{6}|transparent)$/).catch("").default(""),
};

export const sectionSchema = z.discriminatedUnion("type", [
  /** Photo on one side, title + text + button on the other. */
  z.object({
    ...base,
    type: z.literal("split"),
    imageUrl: z.string().default(""),
    side: z.enum(["left", "right"]).default("left"),
    eyebrow: z.string().default(""),
    title: z.string().default(""),
    body: z.string().default(""),
    ...buttonFields,
  }),
  /** A photo the full width of the screen, with optional words and a button on top. */
  z.object({
    ...base,
    type: z.literal("banner"),
    imageUrl: z.string().default(""),
    /** Optional photo shown instead on narrow screens (phones), e.g. a portrait version of a designed cover. */
    mobileImageUrl: z.string().default(""),
    title: z.string().default(""),
    subtitle: z.string().default(""),
    height: z.enum(["short", "tall", "full"]).default("tall"),
    align: z.enum(["center", "bottom"]).default("center"),
    /** How much the photo is darkened behind the words, 0–80 (%). */
    shade: z.number().int().min(0).max(80).default(30),
    ...buttonFields,
    /** Optional second button next to the first (e.g. two gift registries); it uses the first button's colors. */
    button2Label: z.string().max(80).default(""),
    button2Url: z.string().max(2000).default(""),
  }),
  z.object({ ...base, type: z.literal("hero"), title: z.string(), subtitle: z.string().default(""), imageUrl: z.string().default("") }),
  /** One big sentence in the heading font, e.g. a quote or a line about the couple. */
  z.object({ ...base, type: z.literal("quote"), text: z.string().default(""), author: z.string().default("") }),
  /** Two to four photos side by side. */
  z.object({
    ...base,
    type: z.literal("photos"),
    images: z.array(z.string()).max(8).default([]),
    shape: z.enum(["portrait", "square", "landscape"]).default("portrait"),
    wide: z.boolean().default(false),
  }),
  /** A colored band with a title, a line and a button: "Book your hotel", "RSVP by May 1". */
  z.object({
    ...base,
    type: z.literal("cta"),
    title: z.string().default(""),
    text: z.string().default(""),
    tone: z.enum(["accent", "soft", "dark"]).default("accent"),
    ...buttonFields,
  }),
  /** Up to six cards in columns, each with a photo, title, text and link: things to do, restaurants, dress code… */
  z.object({
    ...base,
    type: z.literal("cards"),
    title: z.string().default(""),
    items: z.array(z.object({
      imageUrl: z.string().default(""),
      title: z.string().default(""),
      text: z.string().default(""),
      ...buttonFields,
    })).max(6).default([]),
  }),
  /** A YouTube or Vimeo video. */
  z.object({ ...base, type: z.literal("video"), title: z.string().default(""), url: z.string().max(2000).default(""), caption: z.string().default("") }),
  /** Moments in order: how we met, first trip, the proposal… */
  z.object({
    ...base,
    type: z.literal("story"),
    title: z.string().default(""),
    items: z.array(z.object({
      date: z.string().default(""),
      title: z.string().default(""),
      text: z.string().default(""),
      imageUrl: z.string().default(""),
    })).max(20).default([]),
  }),
  z.object({ ...base, type: z.literal("countdown") }),
  z.object({ ...base, type: z.literal("text"), title: z.string(), body: z.string().default("") }),
  z.object({ ...base, type: z.literal("schedule"), title: z.string() }),
  z.object({
    ...base,
    type: z.literal("gifts"),
    title: z.string(),
    text: z.string().default(""),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
  }),
  z.object({ ...base, type: z.literal("gallery"), title: z.string(), images: z.array(z.string()).default([]) }),
  z.object({
    ...base,
    type: z.literal("faq"),
    title: z.string(),
    items: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
  z.object({ ...base, type: z.literal("rsvp"), title: z.string(), text: z.string().default("") }),
  z.object({
    ...base,
    type: z.literal("travel"),
    title: z.string(),
    text: z.string().default(""),
    hotels: z.array(z.object({
      name: z.string().default(""),
      address: z.string().default(""),
      /** Booking link for the room block. */
      url: z.string().default(""),
      /** Group code or "mention our wedding". */
      code: z.string().default(""),
      /** Free text, e.g. "May 1, 2027". */
      deadline: z.string().default(""),
      note: z.string().default(""),
    })).default([]),
    gettingThere: z.string().default(""),
  }),
]);

/** Only plain web links become clickable on the public site. */
export const safeUrl = (u: string) => (/^https?:\/\/[^\s]+$/i.test(u.trim()) ? u.trim() : null);
/** YouTube / Vimeo page link → privacy-friendly embed URL. Anything else → null. */
export function videoEmbed(raw: string): string | null {
  const u = raw.trim();
  const yt = u.match(/^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = u.match(/^https:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d{6,12})(?:\/([0-9a-f]{6,20}))?(?:[?#/].*)?$/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}${vm[2] ? `?h=${vm[2]}` : ""}`;
  return null;
}

/** A block button may also jump to a section on the same page (#rsvp). */
export const safeHref = (u: string) => (/^#[A-Za-z0-9_-]+$/.test(u.trim()) ? u.trim() : safeUrl(u));

export const sectionsSchema = z.array(sectionSchema);
export type SiteSection = z.infer<typeof sectionSchema>;
export type SectionType = SiteSection["type"];

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Cover",
  banner: "Wide photo banner",
  split: "Photo + text",
  quote: "Big quote",
  photos: "Photo row",
  cta: "Button band",
  cards: "Cards",
  video: "Video",
  story: "Our story timeline",
  countdown: "Countdown",
  text: "Text",
  schedule: "Schedule & venues",
  gifts: "Registry",
  gallery: "Gallery",
  faq: "FAQ",
  rsvp: "RSVP",
  travel: "Travel & stay",
};

export function parseSections(raw: unknown): SiteSection[] {
  const r = sectionsSchema.safeParse(raw);
  return r.success ? r.data : [];
}

/** Blocks that can never be menu items: the cover is the top, RSVP has its own link, a countdown has no place to jump to. */
export const NO_MENU: SectionType[] = ["hero", "rsvp", "countdown"];
/** Blocks whose title shows in the menu unless turned off. */
const MENU_BY_DEFAULT: SectionType[] = ["text", "schedule", "gifts", "gallery", "faq", "travel", "cards", "story", "split", "banner", "video"];
export const MAX_MENU_LINKS = 7;

/** The menu name a block would get, before the couple renames it. */
export function defaultMenuLabel(s: SiteSection): string {
  const t = "title" in s ? s.title.trim().split("\n")[0].trim() : "";
  return t || SECTION_LABELS[s.type];
}

export function inMenu(s: SiteSection): boolean {
  if (NO_MENU.includes(s.type)) return false;
  if (s.inMenu !== undefined) return s.inMenu;
  return MENU_BY_DEFAULT.includes(s.type) && ("title" in s ? !!s.title.trim() : false);
}

/** Top menu of the public site, in page order. */
export function menuLinks(sections: SiteSection[]): { id: string; label: string }[] {
  return sections.filter((s) => !s.hidden && inMenu(s))
    .map((s) => ({ id: s.id, label: s.menuLabel?.trim() || defaultMenuLabel(s) }))
    .slice(0, MAX_MENU_LINKS);
}
