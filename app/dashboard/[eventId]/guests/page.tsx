import { PLAN_SEAT_SELECT, asPlanSeats, tableLabels } from "@/lib/seating-plans";
import { requireEvent } from "@/lib/auth";
import { guestStatus } from "@/lib/messaging/audience";
import { loadGuests, loadSessions } from "@/lib/data";
import { env } from "@/lib/env";
import type { SeatingConstraintRow } from "@/lib/types";
import { AddInvitation } from "./add-invitation";
import { GuestList, type HouseholdInfo } from "./guest-list";
import { CsvImport } from "./csv-import";
import { DuplicatesCard, type DupPerson, type DupView } from "./duplicates-card";
import { TrashCard, type TrashItem } from "./trash-card";
import { findDuplicates, pairKey } from "@/lib/guests/duplicates";

export default async function GuestsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit, access } = await requireEvent(eventId, { area: "guests" });
  const [guests, sessions, { data: lastMsgs }, { data: constraints }, { data: seats }, { data: households }, { data: notDup }, { data: trash }] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("messages").select("guest_id,channel,status,queued_at").eq("event_id", eventId).order("queued_at", { ascending: false }),
    supabase.from("seating_constraints").select("*").eq("event_id", eventId),
    supabase.from("seat_assignments").select(PLAN_SEAT_SELECT).eq("event_id", eventId),
    supabase.from("households").select("id,name,token,side,tags,notes,max_plus_ones").eq("event_id", eventId).order("created_at"),
    supabase.from("guest_not_duplicates").select("guest_a,guest_b").eq("event_id", eventId),
    supabase.from("trash").select("id,kind,label,deleted_at,deleted_by_email,data->guests").eq("event_id", eventId)
      .gte("deleted_at", new Date(Date.now() - 30 * 86_400_000).toISOString()).order("deleted_at", { ascending: false }).limit(100),
  ]);
  const last: Record<string, { email?: string; whatsapp?: string; sms?: string }> = {};
  for (const m of lastMsgs ?? []) {
    last[m.guest_id] ??= {};
    last[m.guest_id][m.channel as "email" | "whatsapp" | "sms"] ??= m.status;
  }
  const tableOf = Object.fromEntries(tableLabels(asPlanSeats(seats), new Map(sessions.map((x) => [x.id, x.name]))));

  // Possible duplicates, side by side; the invitation's contact is its first email or phone.
  const hhName = new Map((households ?? []).map((h) => [h.id, h.name]));
  const contactOf = new Map<string, string>();
  for (const g of guests) if (!contactOf.has(g.household_id) && (g.email || g.phone)) contactOf.set(g.household_id, (g.email || g.phone)!);
  const byId = new Map(guests.map((g) => [g.id, g]));
  const person = (id: string): DupPerson => {
    const g = byId.get(id)!;
    return { id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), invitation: hhName.get(g.household_id) ?? "", contact: g.email || g.phone || contactOf.get(g.household_id) || null,
      status: guestStatus(g), table: tableOf[id] || null, dietary: g.dietary };
  };
  const dupPairs: DupView[] = findDuplicates(guests, new Set((notDup ?? []).map((d) => pairKey(d.guest_a, d.guest_b))))
    .slice(0, 30).map((d) => ({ a: person(d.a), b: person(d.b), reason: d.reason }));
  const trashItems: TrashItem[] = (trash ?? []).map((t) => ({
    id: t.id, kind: t.kind as TrashItem["kind"], label: t.label, deletedAt: t.deleted_at, by: t.deleted_by_email,
    people: Array.isArray(t.guests) ? t.guests.length : 0,
  }));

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
      top={<DuplicatesCard eventId={eventId} pairs={dupPairs} canEdit={canEdit} />}
      bottom={<TrashCard eventId={eventId} items={trashItems} canEdit={canEdit} />}
    />
  );
}
