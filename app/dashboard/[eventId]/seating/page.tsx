import { requireEvent } from "@/lib/auth";
import { loadGuests } from "@/lib/data";
import { env } from "@/lib/env";
import { guestStatus } from "@/lib/messaging/audience";
import type { LayoutItemRow, LayoutRow, SeatAssignmentRow, SeatingConstraintRow, SeatingTableRow } from "@/lib/types";
import { EditorLoader } from "./editor-loader";

export default async function SeatingPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "seating" });
  let { data: layout } = await supabase.from("venue_layouts").select("*").eq("event_id", eventId).order("created_at").limit(1).maybeSingle<LayoutRow>();
  if (!layout && canEdit) ({ data: layout } = await supabase.from("venue_layouts").insert({ event_id: eventId, name: "Main hall" }).select("*").single<LayoutRow>());
  if (!layout) return <p>No floor plan yet.</p>;

  const [guests, { data: tables }, { data: items }, { data: assignments }, { data: constraints }] = await Promise.all([
    loadGuests(supabase, eventId),
    supabase.from("seating_tables").select("*").eq("layout_id", layout.id),
    supabase.from("layout_items").select("*").eq("layout_id", layout.id),
    supabase.from("seat_assignments").select("*").eq("layout_id", layout.id),
    supabase.from("seating_constraints").select("*").eq("event_id", eventId),
  ]);

  return (
    <EditorLoader
      eventId={eventId}
      eventTitle={event.hosts ?? event.title}
      appUrl={env.appUrl()}
      layout={layout}
      canEdit={canEdit}
      guests={guests.map((g) => ({
        id: g.id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), householdId: g.household_id, household: g.household.name,
        side: g.household.side, status: guestStatus(g), isChild: g.is_child, meal: g.meal,
        tags: [...new Set([...(g.tags ?? []), ...g.household.tags])], needs: g.needs ?? [],
      }))}
      initialTables={(tables ?? []) as SeatingTableRow[]}
      initialItems={(items ?? []) as LayoutItemRow[]}
      initialAssignments={(assignments ?? []) as SeatAssignmentRow[]}
      initialConstraints={(constraints ?? []) as SeatingConstraintRow[]}
    />
  );
}
