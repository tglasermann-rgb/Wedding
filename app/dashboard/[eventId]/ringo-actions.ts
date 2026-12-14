"use server";
import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions } from "@/lib/data";
import { householdsWithoutContact } from "@/lib/guests/contact";
import { findDuplicates, pairKey } from "@/lib/guests/duplicates";
import { guestStatus } from "@/lib/messaging/audience";
import { daysBetween, nowIn } from "@/lib/planner";
import { ringoGreeting, ringoProgress, ringoSteps, stepsFor, type RingoMood, type RingoStep } from "@/lib/ringo";
import { parseSections } from "@/lib/site/schema";
import { safeTimeZone } from "@/lib/timezone";
import { upcomingPayments, type PaymentRow, type VendorRow } from "@/lib/budget";

export interface RingoState {
  mood: RingoMood;
  greeting: string;
  pct: number;
  done: number;
  total: number;
  todo: RingoStep[];
  steps: RingoStep[];
}

/** What Ringo knows about the event, limited to the areas this member can edit. */
export async function loadRingo(eventId: string): Promise<RingoState | null> {
  try {
    const { supabase, event, access } = await requireEvent(eventId);
    const [guests, sessions, { data: site }, { count: messagesSent }, { count: timelineItems }, { data: tables }, { data: notDup }] = await Promise.all([
      loadGuests(supabase, eventId),
      loadSessions(supabase, eventId),
      supabase.from("event_sites").select("published,sections").eq("event_id", eventId).maybeSingle(),
      supabase.from("messages").select("id", { count: "exact", head: true }).eq("event_id", eventId),
      supabase.from("timeline_items").select("id", { count: "exact", head: true }).eq("event_id", eventId),
      supabase.from("seating_tables").select("capacity, layout:venue_layouts!inner(session_id)").eq("event_id", eventId).is("layout.session_id", null),
      supabase.from("guest_not_duplicates").select("guest_a,guest_b").eq("event_id", eventId),
    ]);
    const today = nowIn(safeTimeZone(event.timezone)).day;
    const budget = access.budget === "edit" ? await Promise.all([
      supabase.from("event_budgets").select("total").eq("event_id", eventId).maybeSingle(),
      supabase.from("vendors").select("*").eq("event_id", eventId),
      supabase.from("vendor_payments").select("*").eq("event_id", eventId).is("paid_on", null),
    ]).then(([b, v, p]) => ({
      set: b.data?.total != null,
      vendors: v.data?.length ?? 0,
      overduePayments: upcomingPayments((v.data ?? []) as VendorRow[], (p.data ?? []) as PaymentRow[], today).filter((x) => x.overdue).length,
    })) : undefined;
    const steps = ringoSteps({
      eventDate: event.event_date,
      rsvpDeadline: event.rsvp_deadline,
      sessions: sessions.map((s) => ({ name: s.name, startsAt: s.starts_at, venue: s.venue_name, address: s.address })),
      site: site ? { published: site.published, sections: parseSections(site.sections) } : null,
      guests: guests.length,
      householdsNoContact: householdsWithoutContact(guests),
      duplicates: findDuplicates(guests, new Set((notDup ?? []).map((d) => pairKey(d.guest_a, d.guest_b)))).length,
      attending: guests.filter((g) => guestStatus(g) === "yes").length,
      chairs: (tables ?? []).reduce((a, t) => a + t.capacity, 0),
      tables: tables?.length ?? 0,
      messagesSent: messagesSent ?? 0,
      timelineItems: timelineItems ?? 0,
      budget,
      daysToGo: event.event_date ? daysBetween(today, event.event_date) : null,
    });
    const mine = stepsFor(steps, (a) => access[a] === "edit");
    const p = ringoProgress(mine);
    const g = ringoGreeting(p, event.event_date ? daysBetween(today, event.event_date) : null);
    return { mood: g.mood, greeting: g.text, pct: p.pct, done: p.done, total: p.total, todo: p.todo, steps: mine };
  } catch {
    return null;
  }
}
