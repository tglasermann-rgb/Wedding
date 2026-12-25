import type { Metadata } from "next";
import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions } from "@/lib/data";
import { guestStatus } from "@/lib/messaging/audience";
import { PLAN_SEAT_SELECT, asPlanSeats, tablesFor } from "@/lib/seating-plans";
import { isInvitedTo } from "@/lib/sessions";
import { CheckinApp, type CheckinHousehold } from "./checkin-app";

export const metadata: Metadata = { title: "Check-in" };

export default async function CheckinPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ s?: string }> }) {
  const { eventId } = await params;
  const { s } = await searchParams;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "checkin" });
  const [guests, sessions, { data: seats }] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("seat_assignments").select(PLAN_SEAT_SELECT).eq("event_id", eventId),
  ]);
  // One event of the celebration (the Shabbat dinner…), or the general check-in when none is picked.
  const session = sessions.length > 1 ? sessions.find((x) => x.id === s) ?? null : null;
  const sid = session?.id ?? null;
  const { data: arrivals } = sid
    ? await supabase.from("session_checkins").select("guest_id, checked_in_at").eq("session_id", sid)
    : { data: [] as { guest_id: string; checked_in_at: string }[] };
  const arrivedAt = new Map((arrivals ?? []).map((a) => [a.guest_id, a.checked_in_at]));
  const tableOf = tablesFor(asPlanSeats(seats), sid);

  const byHousehold = new Map<string, CheckinHousehold>();
  for (const g of guests) {
    if (sid && !isInvitedTo(g, sid)) continue;
    const h = byHousehold.get(g.household.id) ?? { id: g.household.id, name: g.household.name, token: g.household.token, members: [] };
    h.members.push({
      id: g.id,
      name: `${g.first_name} ${g.last_name ?? ""}`.trim(),
      child: g.is_child,
      status: guestStatus(g, sid ?? undefined),
      table: tableOf.get(g.id) ?? null,
      meal: g.meal,
      dietary: g.dietary,
      checkedInAt: sid ? arrivedAt.get(g.id) ?? null : g.checked_in_at,
    });
    byHousehold.set(h.id, h);
  }

  return (
    <CheckinApp
      key={sid ?? "general"}
      eventId={eventId}
      eventName={event.hosts ?? event.title}
      households={[...byHousehold.values()].sort((a, b) => a.name.localeCompare(b.name))}
      canEdit={canEdit}
      qr={event.checkin_qr !== false}
      sessionId={sid}
      sessions={sessions.length > 1 ? sessions.map((x) => ({ id: x.id, name: x.name })) : []}
    />
  );
}
