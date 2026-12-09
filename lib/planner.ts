/** Day-of timeline and checklist helpers shared by the dashboard pages. Pure. */

/** "YYYY-MM-DD" and minutes since midnight, now, in the event's time zone. */
export function nowIn(tz: string, at = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(at).map((p) => [p.type, p.value]));
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export const toMinutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
export function fmtTime(t: string) {
  const m = toMinutes(t);
  const h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export interface TimedItem { id: string; day: string | null; start_time: string; end_time: string | null }

/** Which item is happening now and which is next, given the event day as a default. */
export function liveState<T extends TimedItem>(items: T[], eventDay: string | null, now: { day: string; minutes: number }) {
  const today = items.filter((i) => (i.day ?? eventDay) === now.day).sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));
  let current: { item: T; progress: number } | null = null;
  let next: { item: T; inMinutes: number } | null = null;
  today.forEach((it, i) => {
    const start = toMinutes(it.start_time);
    const end = it.end_time ? toMinutes(it.end_time) : today[i + 1] ? toMinutes(today[i + 1].start_time) : start + 30;
    if (now.minutes >= start && now.minutes < end) current = { item: it, progress: (now.minutes - start) / Math.max(end - start, 1) };
    if (start > now.minutes && !next) next = { item: it, inMinutes: start - now.minutes };
  });
  return { current, next } as { current: { item: T; progress: number } | null; next: { item: T; inMinutes: number } | null };
}

export const SAMPLE_DAY: { start: string; end?: string; title: string; notes?: string; people?: string }[] = [
  { start: "09:00", title: "Hair & makeup", people: "Wedding party" },
  { start: "12:00", title: "Photographer & videographer arrive" },
  { start: "13:30", title: "Getting dressed", notes: "Detail shots: rings, shoes, invitation suite." },
  { start: "14:30", title: "First look" },
  { start: "15:00", title: "Wedding party photos" },
  { start: "15:40", end: "16:00", title: "Everyone tucked away", notes: "Ceremony details, venue shots and guest arrival." },
  { start: "16:00", end: "16:30", title: "Ceremony", notes: "Family stays with the photographer after the ceremony." },
  { start: "16:30", title: "Family photos", notes: "Combined family photos of both sides." },
  { start: "17:00", title: "Cocktail hour" },
  { start: "18:00", title: "Grand entrance" },
  { start: "18:15", title: "Dinner" },
  { start: "19:15", title: "Toasts" },
  { start: "19:30", title: "First dance" },
  { start: "20:30", title: "Cake cutting" },
  { start: "22:30", title: "Send-off" },
];

/** Recommended checklist, in months (or days, when negative fractions) before the date. */
export const CHECKLIST: { title: string; monthsBefore: number; category: string }[] = [
  { title: "Set the budget", monthsBefore: 12, category: "Planning" },
  { title: "Draft the guest list", monthsBefore: 12, category: "Guests" },
  { title: "Book the venue", monthsBefore: 11, category: "Vendors" },
  { title: "Book the photographer", monthsBefore: 10, category: "Vendors" },
  { title: "Book the caterer", monthsBefore: 10, category: "Vendors" },
  { title: "Book the band or DJ", monthsBefore: 9, category: "Vendors" },
  { title: "Publish your wedding website", monthsBefore: 9, category: "Guests" },
  { title: "Send save-the-dates", monthsBefore: 8, category: "Guests" },
  { title: "Book the florist", monthsBefore: 8, category: "Vendors" },
  { title: "Reserve hotel room blocks", monthsBefore: 7, category: "Guests" },
  { title: "Buy the attire", monthsBefore: 7, category: "Attire" },
  { title: "Book the officiant", monthsBefore: 6, category: "Vendors" },
  { title: "Order the cake", monthsBefore: 5, category: "Vendors" },
  { title: "Send invitations", monthsBefore: 3, category: "Guests" },
  { title: "Book hair & makeup", monthsBefore: 3, category: "Vendors" },
  { title: "Get the marriage license", monthsBefore: 1.5, category: "Planning" },
  { title: "RSVP deadline: chase late replies", monthsBefore: 1.2, category: "Guests" },
  { title: "Final dress fitting", monthsBefore: 1, category: "Attire" },
  { title: "Finish the seating chart", monthsBefore: 0.75, category: "Guests" },
  { title: "Send the final head count to the caterer", monthsBefore: 0.5, category: "Vendors" },
  { title: "Share the day-of timeline with vendors", monthsBefore: 0.5, category: "Vendors" },
  { title: "Prepare final payments and tip envelopes", monthsBefore: 0.25, category: "Vendors" },
  { title: "Print escort cards", monthsBefore: 0.25, category: "Guests" },
  { title: "Send thank-you cards", monthsBefore: -1, category: "Guests" },
];

export function dueDateFor(eventDate: string, monthsBefore: number) {
  const d = new Date(eventDate + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() - Math.round(monthsBefore * 30.4));
  return d.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(from + "T12:00:00Z")) / 86_400_000);
}

/** Short, coloured due-date label for a task. */
export function dueLabel(due: string | null, today: string) {
  if (!due) return null;
  const d = daysBetween(today, due);
  if (d < 0) return { text: `${-d} day${d === -1 ? "" : "s"} late`, tone: "bg-red-50 text-red-700" };
  if (d === 0) return { text: "Today", tone: "bg-amber-50 text-amber-800" };
  if (d <= 14) return { text: `In ${d} day${d === 1 ? "" : "s"}`, tone: "bg-amber-50 text-amber-800" };
  return { text: `Due ${new Date(due + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}`, tone: "bg-stone-100 text-stone-600" };
}
