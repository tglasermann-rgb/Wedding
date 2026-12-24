/**
 * The date an invitation shows. One day: that day ("Saturday, April 3, 2027"). Events on several days:
 * from the first to the last ("April 1 – 3, 2027"), with no single time or venue, since there are several.
 */
import { safeTimeZone } from "./timezone";

type Ev = { event_date: string | null; timezone: string | null; locale: string | null };

export interface InvitationDates {
  /** For the invitation card, the envelope email and link previews. */
  long: string;
  /** For {{event_date}} in messages: "April 3, 2027" or "April 1 – 3, 2027". */
  short: string;
  /** True when the events fall on more than one day. */
  range: boolean;
  /** The first timed event, if any. */
  first: Date | null;
}

const dayKey = (d: Date, timeZone: string) =>
  d.toLocaleDateString("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });

export function invitationDates(event: Ev, sessions: { starts_at: string | null }[]): InvitationDates {
  const locale = event.locale || "en-US";
  const timeZone = safeTimeZone(event.timezone);
  const timed = sessions.filter((s) => s.starts_at).map((s) => new Date(s.starts_at!)).sort((a, b) => +a - +b);
  if (!timed.length) {
    if (!event.event_date) return { long: "", short: "", range: false, first: null };
    const d = new Date(event.event_date + "T12:00:00");
    return {
      long: d.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
      short: d.toLocaleDateString(locale, { dateStyle: "long" }),
      range: false,
      first: null,
    };
  }
  const first = timed[0];
  const last = timed[timed.length - 1];
  if (dayKey(first, timeZone) === dayKey(last, timeZone)) {
    return {
      long: first.toLocaleDateString(locale, { timeZone, weekday: "long", month: "long", day: "numeric", year: "numeric" }),
      short: first.toLocaleDateString(locale, { timeZone, dateStyle: "long" }),
      range: false,
      first,
    };
  }
  const text = new Intl.DateTimeFormat(locale, { timeZone, month: "long", day: "numeric", year: "numeric" }).formatRange(first, last)
    .replace(/[\u2009\u202f\u00a0]/g, " "); // plain spaces, so it reads the same in every email app
  return { long: text, short: text, range: true, first };
}
