import type { Metadata } from "next";
import { requireEvent } from "@/lib/auth";
import { loadGuests } from "@/lib/data";
import { guestStatus } from "@/lib/messaging/audience";
import { CheckinApp, type CheckinHousehold } from "./checkin-app";

export const metadata: Metadata = { title: "Check-in" };

export default async function CheckinPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "checkin" });
  const [guests, { data: seats }] = await Promise.all([
    loadGuests(supabase, eventId),
    supabase.from("seat_assignments").select("guest_id, table:seating_tables(label)").eq("event_id", eventId),
  ]);
  const tableOf = new Map((seats ?? []).map((s) => [s.guest_id, (s.table as unknown as { label: string } | null)?.label ?? null]));

  const byHousehold = new Map<string, CheckinHousehold>();
  for (const g of guests) {
    const h = byHousehold.get(g.household.id) ?? { id: g.household.id, name: g.household.name, token: g.household.token, members: [] };
    h.members.push({
      id: g.id,
      name: `${g.first_name} ${g.last_name ?? ""}`.trim(),
      child: g.is_child,
      status: guestStatus(g),
      table: tableOf.get(g.id) ?? null,
      meal: g.meal,
      dietary: g.dietary,
      checkedInAt: g.checked_in_at,
    });
    byHousehold.set(h.id, h);
  }

  return (
    <CheckinApp
      eventId={eventId}
      eventName={event.hosts ?? event.title}
      households={[...byHousehold.values()].sort((a, b) => a.name.localeCompare(b.name))}
      canEdit={canEdit}
    />
  );
}
