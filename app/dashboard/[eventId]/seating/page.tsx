import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions } from "@/lib/data";
import { isInvitedTo } from "@/lib/sessions";
import { env } from "@/lib/env";
import { guestStatus } from "@/lib/messaging/audience";
import type { LayoutItemRow, LayoutRow, SeatAssignmentRow, SeatingConstraintRow, SeatingTableRow } from "@/lib/types";
import { EditorLoader } from "./editor-loader";
import { PlanBar } from "./plan-bar";

export default async function SeatingPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ plan?: string }> }) {
  const { eventId } = await params;
  const { plan } = await searchParams;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "seating" });
  let { data: layouts } = await supabase.from("venue_layouts").select("*").eq("event_id", eventId).order("created_at").returns<LayoutRow[]>();
  if (!layouts?.length && canEdit) {
    const { data } = await supabase.from("venue_layouts").insert({ event_id: eventId, name: "Main hall" }).select("*").single<LayoutRow>();
    layouts = data ? [data] : [];
  }
  const layout = layouts?.find((l) => l.id === plan) ?? layouts?.[0];
  if (!layouts || !layout) return <p>No floor plan yet.</p>;

  const [sessions, guests, { data: tables }, { data: items }, { data: assignments }, { data: constraints }] = await Promise.all([
    loadSessions(supabase, eventId),
    loadGuests(supabase, eventId),
    supabase.from("seating_tables").select("*").eq("layout_id", layout.id),
    supabase.from("layout_items").select("*").eq("layout_id", layout.id),
    supabase.from("seat_assignments").select("*").eq("layout_id", layout.id),
    supabase.from("seating_constraints").select("*").eq("event_id", eventId),
  ]);

  // A plan for one event lists only the guests invited to it, and their answer for that event.
  const sid = layout.session_id;
  const pool = sid ? guests.filter((g) => isInvitedTo(g, sid)) : guests;
  const showBar = layouts.length > 1 || sessions.length > 1;

  return (
    <>
    {showBar && (
      <PlanBar eventId={eventId} current={layout.id} canEdit={canEdit}
        plans={layouts.map((l) => ({ id: l.id, name: l.name, sessionId: l.session_id }))}
        sessions={sessions.map((x) => ({ id: x.id, name: x.name, inviteAll: x.invite_all }))} />
    )}
    <EditorLoader
      key={layout.id}
      eventId={eventId}
      eventTitle={event.hosts ?? event.title}
      appUrl={env.appUrl()}
      layout={layout}
      canEdit={canEdit}
      guests={pool.map((g) => ({
        id: g.id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), householdId: g.household_id, household: g.household.name,
        side: g.household.side, status: guestStatus(g, sid ?? undefined), isChild: g.is_child, meal: g.meal,
        tags: [...new Set([...(g.tags ?? []), ...g.household.tags])], needs: g.needs ?? [],
      }))}
      initialTables={(tables ?? []) as SeatingTableRow[]}
      initialItems={(items ?? []) as LayoutItemRow[]}
      initialAssignments={(assignments ?? []) as SeatAssignmentRow[]}
      initialConstraints={(constraints ?? []) as SeatingConstraintRow[]}
    />
    </>
  );
}
