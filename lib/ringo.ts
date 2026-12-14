/**
 * Ringo, the ring that walks the couple and their team through setting up their celebration.
 * Pure: given what the event already has, it returns a checklist and the next things to do.
 */
import type { Area } from "./permissions";
import type { SiteSection } from "./site/schema";

export interface RingoFacts {
  eventDate: string | null;
  rsvpDeadline: string | null;
  sessions: { name: string; startsAt: string | null; venue: string | null; address: string | null }[];
  site: { published: boolean; sections: SiteSection[] } | null;
  guests: number;
  householdsNoContact: number;
  /** Possible duplicate guests nobody has reviewed yet. */
  duplicates?: number;
  attending: number;
  chairs: number;
  tables: number;
  messagesSent: number;
  timelineItems: number;
  /** Budget & vendors, when this member can see them. */
  budget?: { set: boolean; vendors: number; overduePayments: number };
  /** Days until the event, when it has a date. */
  daysToGo: number | null;
}

export interface RingoStep {
  id: string;
  area: Area;
  /** Checklist line, e.g. "Cover photo". */
  label: string;
  done: boolean;
  /** What Ringo says when this is the next thing to do. */
  say: string;
  cta: string;
  /** Path under the event's dashboard, e.g. "/site". */
  path: string;
  optional?: boolean;
}

const visible = <T extends SiteSection["type"]>(s: SiteSection[], type: T) =>
  s.filter((x): x is Extract<SiteSection, { type: T }> => x.type === type && !x.hidden);
const blank = (v: string | undefined | null) => !v || !v.trim();

/** Everything Ringo checks, in the order it suggests doing it. */
export function ringoSteps(f: RingoFacts): RingoStep[] {
  const steps: RingoStep[] = [];
  const add = (s: RingoStep) => steps.push(s);

  add({ id: "date", area: "settings", label: "Event date", done: !!f.eventDate, path: "/settings", cta: "Set the date",
    say: "First things first: when is the big day? Add the date so the countdown and reminders work." });

  const noTime = f.sessions.filter((s) => !s.startsAt);
  const noPlace = f.sessions.filter((s) => blank(s.venue) || blank(s.address));
  add({ id: "sessions", area: "settings", label: "Time & place of each event", done: f.sessions.length > 0 && !noTime.length && !noPlace.length,
    path: "/settings", cta: "Add the details",
    say: !f.sessions.length ? "Add the events of your celebration — the ceremony, the party, maybe a welcome dinner."
      : noPlace.length ? `${listNames(noPlace)} ${noPlace.length === 1 ? "is" : "are"} missing the venue or address. Guests will want a map!`
      : `What time does ${listNames(noTime)} start? Guests see it on the website and in their calendar.` });

  const sections = f.site?.sections ?? [];
  const hero = visible(sections, "hero")[0];
  add({ id: "cover", area: "website", label: "Cover photo", done: !hero || !blank(hero.imageUrl), path: "/site", cta: "Add a photo",
    say: "Your website cover has no photo yet. A favourite picture of you two makes it feel like yours." });

  const emptyTexts = visible(sections, "text").filter((t) => blank(t.body));
  add({ id: "texts", area: "website", label: "Website texts", done: !emptyTexts.length, path: "/site", cta: "Write it",
    say: emptyTexts.length === 1
      ? `“${emptyTexts[0].title}” on your website is still empty. A few lines are enough — or hide the section.`
      : `${emptyTexts.length} sections of your website are still empty: ${listTitles(emptyTexts)}. Fill them in or hide them.` });

  const gifts = visible(sections, "gifts")[0];
  add({ id: "registry", area: "website", label: "Registry links", done: !gifts || gifts.links.length > 0 || !blank(gifts.text), path: "/site", cta: "Add the registry", optional: true,
    say: "Guests always ask about gifts. Add your registry links, or a note, to the Registry section." });

  const gallery = visible(sections, "gallery")[0];
  add({ id: "gallery", area: "website", label: "Gallery photos", done: !gallery || gallery.images.length > 0, path: "/site", cta: "Add photos", optional: true,
    say: "The gallery on your website is empty. Add a few photos, or hide it until you have them." });

  const faq = visible(sections, "faq")[0];
  if (faq) add({ id: "faq", area: "website", label: "FAQ answers", done: faq.items.some((i) => !blank(i.q) && !blank(i.a)), path: "/site", cta: "Answer FAQs", optional: true,
    say: "Your FAQ has no answers yet. Parking, kids, dress code… answer them once here instead of fifty times by WhatsApp." });

  add({ id: "deadline", area: "settings", label: "RSVP deadline", done: !!f.rsvpDeadline, path: "/settings", cta: "Pick a deadline",
    say: "Pick an RSVP deadline. It goes on the invitation and helps you give the caterer a final number on time." });

  add({ id: "publish", area: "website", label: "Website published", done: !!f.site?.published, path: "/site", cta: "Publish",
    say: "Your website looks ready to share. Publish it so guests can open their invitation link." });

  add({ id: "guests", area: "guests", label: "Guest list", done: f.guests > 0, path: "/guests", cta: "Add guests",
    say: "Time to add your guests — one invitation per couple or family. You can also import an Excel sheet." });

  add({ id: "contacts", area: "guests", label: "A contact for every invitation", done: f.guests > 0 && f.householdsNoContact === 0, path: "/guests", cta: "Add contacts",
    say: f.householdsNoContact === 1 ? "One invitation has no email or phone, so it can't be sent. Add one for someone in it."
      : `${f.householdsNoContact} invitations have no email or phone, so they can't be sent. One per invitation is enough.` });

  if (f.duplicates) add({ id: "duplicates", area: "guests", label: "No duplicate guests", done: false, path: "/guests", cta: "Review",
    say: f.duplicates === 1 ? "It looks like someone was added twice. Have a look — keep one, or tell me they're different people."
      : `${f.duplicates} guests look like they were added twice. Have a look — keep one of each, or tell me they're different people.` });

  add({ id: "send", area: "messages", label: "Invitations sent", done: f.messagesSent > 0, path: "/messages", cta: "Send invitations",
    say: "Everything's in place — send the invitations! Each family gets its own link by WhatsApp or email." });

  add({ id: "timeline", area: "timeline", label: "Run of show", done: f.timelineItems > 0, path: "/timeline", cta: "Plan the day", optional: true,
    say: "Sketch the run of the day — ceremony, dinner, first dance. You can share it with your vendors." });

  if (f.budget) {
    add({ id: "budget", area: "budget", label: "Budget", done: f.budget.set || f.budget.vendors > 0, path: "/budget", cta: "Set a budget", optional: true,
      say: "Want to keep an eye on the money? Set a total budget and add your vendors — I'll remind you when a payment is due." });
    if (f.budget.overduePayments) add({ id: "payments", area: "budget", label: "Vendor payments up to date", done: false, path: "/budget", cta: "See payments",
      say: f.budget.overduePayments === 1 ? "A vendor payment is past its due date. Pay it, or mark it as paid if you already did."
        : `${f.budget.overduePayments} vendor payments are past their due date. Pay them, or mark them as paid if you already did.` });
  }

  if (f.attending > 0 && f.tables > 0) add({ id: "chairs", area: "seating", label: "Enough chairs", done: f.chairs >= f.attending, path: "/seating", cta: "Add tables",
    say: `${f.attending} guests are coming but there are only ${f.chairs} chairs on the floor plan. Add ${f.attending - f.chairs} more.` });

  return steps;
}

function listNames(xs: { name: string }[]) {
  const n = xs.map((x) => x.name);
  return n.length <= 2 ? n.join(" and ") : `${n.slice(0, 2).join(", ")} and ${n.length - 2} more`;
}
function listTitles(xs: { title: string }[]) {
  return xs.map((x) => `“${x.title}”`).join(", ");
}

/** Steps a member can act on: only the areas they can edit. */
export function stepsFor(steps: RingoStep[], canEdit: (a: Area) => boolean) {
  return steps.filter((s) => canEdit(s.area));
}

export function ringoProgress(steps: RingoStep[]) {
  const required = steps.filter((s) => !s.optional);
  const done = required.filter((s) => s.done).length;
  return {
    done,
    total: required.length,
    pct: required.length ? Math.round((done / required.length) * 100) : 100,
    /** What to do next, required steps first. */
    todo: [...steps.filter((s) => !s.done && !s.optional), ...steps.filter((s) => !s.done && s.optional)],
  };
}

export type RingoMood = "hello" | "thinking" | "proud" | "party";

/** A line for the top of Ringo's panel. */
export function ringoGreeting(p: { pct: number; todo: RingoStep[] }, daysToGo: number | null, firstName?: string | null): { mood: RingoMood; text: string } {
  const hi = firstName ? `Hi ${firstName}!` : "Hi!";
  if (!p.todo.length) {
    const when = daysToGo != null && daysToGo >= 0 ? ` ${daysToGo === 0 ? "Today's the day!" : `${daysToGo} ${daysToGo === 1 ? "day" : "days"} to go.`}` : "";
    return { mood: "party", text: `${hi} Everything I check is done. You're all set!${when}` };
  }
  if (p.pct >= 70) return { mood: "proud", text: `${hi} You're ${p.pct}% there — just a few things left.` };
  if (p.pct === 0) return { mood: "hello", text: `${hi} I'm Ringo. I'll walk you through setting up your celebration, one step at a time.` };
  return { mood: "thinking", text: `${hi} You're ${p.pct}% done. Here's what I'd do next.` };
}
