import { z } from "zod";

const base = { id: z.string().min(1), hidden: z.boolean().optional() };

/** Where a block's button points: a section on the page (#id) or a web link. */
const buttonFields = { buttonLabel: z.string().max(80).default(""), buttonUrl: z.string().max(2000).default("") };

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
    title: z.string().default(""),
    subtitle: z.string().default(""),
    height: z.enum(["short", "tall", "full"]).default("tall"),
    align: z.enum(["center", "bottom"]).default("center"),
    /** How much the photo is darkened behind the words, 0–80 (%). */
    shade: z.number().int().min(0).max(80).default(30),
    ...buttonFields,
  }),
  z.object({ ...base, type: z.literal("hero"), title: z.string(), subtitle: z.string().default(""), imageUrl: z.string().default("") }),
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
/** A block button may also jump to a section on the same page (#rsvp). */
export const safeHref = (u: string) => (/^#[A-Za-z0-9_-]+$/.test(u.trim()) ? u.trim() : safeUrl(u));

export const sectionsSchema = z.array(sectionSchema);
export type SiteSection = z.infer<typeof sectionSchema>;
export type SectionType = SiteSection["type"];

export const SECTION_LABELS: Record<SectionType, string> = {
  hero: "Cover",
  banner: "Wide photo banner",
  split: "Photo + text",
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
