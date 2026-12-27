/**
 * Self-serve plans. Each is a monthly Stripe subscription for one event; the amount lives in
 * Stripe (a recurring Price whose id is in the env var `priceEnv`), so prices change there
 * without a deploy. Limits are applied to the event when it is created or the plan changes.
 */
export type PlanId = "essential" | "complete" | "destination";

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  limits: { max_guests: number; max_messages: number };
  features: string[];
  highlight?: boolean;
  priceEnv: string;
}

/** Every plan has every feature; plans differ in guests, messages and how much our team helps. */
export const INCLUDED = [
  "Website with every template and your own logo",
  "Personal RSVP link for each household",
  "Email and WhatsApp invitations with reminders",
  "Seating chart, QR check-in and live photo album",
];

export const PLANS: Record<PlanId, Plan> = {
  essential: {
    id: "essential",
    name: "Essential",
    tagline: "Intimate celebrations",
    limits: { max_guests: 100, max_messages: 500 },
    features: ["Up to 100 guests", "500 emails and WhatsApp messages", "Help by email"],
    priceEnv: "STRIPE_PRICE_ESSENTIAL",
  },
  complete: {
    id: "complete",
    name: "Complete",
    tagline: "Most weddings and parties",
    limits: { max_guests: 250, max_messages: 2000 },
    features: ["Up to 250 guests", "2,000 emails and WhatsApp messages", "Help by email and WhatsApp"],
    highlight: true,
    priceEnv: "STRIPE_PRICE_COMPLETE",
  },
  destination: {
    id: "destination",
    name: "Destination",
    tagline: "Weekends away and big guest lists",
    limits: { max_guests: 600, max_messages: 6000 },
    features: ["Up to 600 guests", "6,000 emails and WhatsApp messages", "Priority help from our team"],
    priceEnv: "STRIPE_PRICE_DESTINATION",
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
export const isPlanId = (v: unknown): v is PlanId => typeof v === "string" && v in PLANS;

/** Which plan a Stripe price belongs to, given the configured price ids. */
export function planForPrice(priceId: string | null | undefined, priceIds: Partial<Record<PlanId, string>>): PlanId | null {
  if (!priceId) return null;
  return PLAN_IDS.find((id) => priceIds[id] === priceId) ?? null;
}

/**
 * Event status for a subscription status. A late payment (past_due) keeps the event running
 * while Stripe retries the card; once the subscription ends, RSVPs and sending pause
 * (the website stays up, nothing is deleted).
 */
export function eventStatusFor(subscriptionStatus: string): "active" | "draft" {
  return ["active", "trialing", "past_due"].includes(subscriptionStatus) ? "active" : "draft";
}

const RESERVED = ["login", "dashboard", "admin", "api", "auth", "app", "www", "help", "plan", "pricing", "welcome", "start", "privacy", "terms", "account", "p", "v", "i", "r"];
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,60}[a-z0-9]$/;
export const isReservedSlug = (slug: string) => RESERVED.includes(slug);

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** "$39" or "$39.50" per month, in the price's currency. */
export function formatMonthly(unitAmount: number | null, currency: string) {
  if (unitAmount == null) return null;
  const whole = unitAmount % 100 === 0;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(unitAmount / 100) + "/mo";
}

/** What we ask before checkout. Also travels to Stripe as metadata (strings only) and back in the webhook. */
export const EVENT_TYPE_VALUES = ["wedding", "bar_mitzvah", "bat_mitzvah", "brit_milah", "quinceanera", "generic"] as const;

export interface CheckoutDetails {
  plan: PlanId;
  type: (typeof EVENT_TYPE_VALUES)[number];
  hosts: string;
  title: string;
  slug: string;
  event_date: string;
  email: string;
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Validates checkout details from a form or from Stripe metadata. */
export function parseCheckoutDetails(raw: Record<string, unknown>): { ok: true; details: CheckoutDetails } | { ok: false; error: string } {
  const plan = raw.plan;
  if (!isPlanId(plan)) return { ok: false, error: "Pick a plan." };
  const type = raw.type;
  if (typeof type !== "string" || !(EVENT_TYPE_VALUES as readonly string[]).includes(type)) return { ok: false, error: "Tell us what you’re celebrating." };
  const hosts = clean(raw.hosts, 80);
  if (hosts.length < 2) return { ok: false, error: "Add the names of who’s celebrating." };
  const email = clean(raw.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That email doesn’t look right." };
  const slug = clean(raw.slug, 62) || slugify(hosts);
  if (!SLUG_RE.test(slug)) return { ok: false, error: "Your web address can use lowercase letters, numbers and hyphens (3 to 62)." };
  if (isReservedSlug(slug)) return { ok: false, error: "That web address is reserved. Try another one." };
  const event_date = clean(raw.event_date, 10);
  if (event_date && (!/^\d{4}-\d{2}-\d{2}$/.test(event_date) || Number.isNaN(Date.parse(event_date)))) return { ok: false, error: "That date doesn’t look right." };
  const title = clean(raw.title, 120) || (type === "wedding" ? `${hosts}’s Wedding` : `${hosts}’s Celebration`);
  return { ok: true, details: { plan, type: type as CheckoutDetails["type"], hosts, title, slug, event_date, email } };
}

/** A free web address close to `slug`: slug, slug-2 … slug-9, then a random suffix. */
export function slugCandidates(slug: string, random = () => Math.random().toString(36).slice(2, 6)): string[] {
  const base = slug.slice(0, 56).replace(/-+$/, "");
  return [slug, ...Array.from({ length: 8 }, (_, i) => `${base}-${i + 2}`), `${base}-${random()}`];
}

/** Subscriptions end on their own this many days after the event. */
export const DAYS_AFTER_EVENT = 7;

/**
 * When the subscription should end: the end of the day (UTC) a week after the event.
 * A renewal that falls before that is charged in full (no proration, no refund).
 * No date: keep renewing. Already past: end when the period already paid for ends.
 */
export function planEndsAt(eventDate: string | null | undefined, nowMs = Date.now()): number | "max_period_end" | null {
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return null;
  const [y, m, d] = eventDate.split("-").map(Number);
  const end = Date.UTC(y, m - 1, d + DAYS_AFTER_EVENT, 23, 59, 59);
  if (Number.isNaN(end)) return null;
  return end > nowMs + 60 * 60_000 ? Math.floor(end / 1000) : "max_period_end";
}
