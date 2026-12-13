import { PLAN_SEAT_SELECT, asPlanSeats, tableLabels } from "@/lib/seating-plans";
import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions } from "@/lib/data";
import { env } from "@/lib/env";
import type { SeatingConstraintRow } from "@/lib/types";
import { AddInvitation } from "./add-invitation";
import { GuestList, type HouseholdInfo } from "./guest-list";
import { CsvImport } from "./csv-import";

export default async function GuestsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit, access } = await requireEvent(eventId, { area: "guests" });
  const [guests, sessions, { data: lastMsgs }, { data: constraints }, { data: seats }, { data: households }] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("messages").select("guest_id,channel,status,queued_at").eq("event_id", eventId).order("queued_at", { ascending: false }),
    supabase.from("seating_constraints").select("*").eq("event_id", eventId),
    supabase.from("seat_assignments").select(PLAN_SEAT_SELECT).eq("event_id", eventId),
    supabase.from("households").select("id,name,token,side,tags,notes").eq("event_id", eventId).order("created_at"),
  ]);
  const last: Record<string, { email?: string; whatsapp?: string }> = {};
  for (const m of lastMsgs ?? []) {
    last[m.guest_id] ??= {};
    last[m.guest_id][m.channel as "email" | "whatsapp"] ??= m.status;
  }
  const tableOf = Object.fromEntries(tableLabels(asPlanSeats(seats), new Map(sessions.map((x) => [x.id, x.name]))));

  const addPanel = (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
      <AddInvitation eventId={eventId} events={sessions.filter((s) => !s.invite_all).map((s) => ({ id: s.id, name: s.name }))} />
      <div>
        <h3 className="mb-1 font-semibold">Or import from Excel / CSV</h3>
        <p className="mb-3 text-xs text-stone-500">One row per person. People with the same &ldquo;Invitation&rdquo; name go on one invitation; its email and phone are the first ones found.</p>
        <CsvImport eventId={eventId} events={sessions.map((x) => ({ id: x.id, name: x.name, inviteAll: x.invite_all }))} />
      </div>
    </div>
  );

  return (
    <GuestList
      eventId={eventId}
      guests={guests}
      sessions={sessions}
      households={(households ?? []) as HouseholdInfo[]}
      constraints={(constraints ?? []) as SeatingConstraintRow[]}
      tableOf={tableOf}
      lastMessage={last}
      canEdit={canEdit}
      canEditSeating={access.seating === "edit"}
      rsvpBase={`${env.appUrl()}/${event.slug}?i=`}
      inviteBase={`${env.appUrl()}/${event.slug}/invite?i=`}
      finalCount={{ due: event.final_count_due, count: event.final_count, at: event.final_count_at }}
      addPanel={addPanel}
    />
  );
}
