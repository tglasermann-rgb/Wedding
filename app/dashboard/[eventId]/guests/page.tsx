import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions } from "@/lib/data";
import { env } from "@/lib/env";
import type { SeatingConstraintRow } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input, Textarea } from "@/components/ui";
import { addHousehold } from "./actions";
import { GuestList } from "./guest-list";
import { CsvImport } from "./csv-import";

export default async function GuestsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId);
  const [guests, sessions, { data: lastMsgs }, { data: constraints }, { data: seats }] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("messages").select("guest_id,channel,status,queued_at").eq("event_id", eventId).order("queued_at", { ascending: false }),
    supabase.from("seating_constraints").select("*").eq("event_id", eventId),
    supabase.from("seat_assignments").select("guest_id, table:seating_tables(label)").eq("event_id", eventId),
  ]);
  const last: Record<string, { email?: string; whatsapp?: string }> = {};
  for (const m of lastMsgs ?? []) {
    last[m.guest_id] ??= {};
    last[m.guest_id][m.channel as "email" | "whatsapp"] ??= m.status;
  }
  const tableOf = Object.fromEntries((seats ?? []).map((s) => [s.guest_id, (s.table as unknown as { label: string } | null)?.label ?? ""]));

  const addPanel = (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h3 className="mb-3 font-semibold">Add an invitation</h3>
        <ActionForm action={addHousehold.bind(null, eventId)} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Invitation name"><Input name="name" placeholder="The Smith Family" /></Field>
            <Field label="Whose side"><Input name="side" placeholder="Emma / Daniel" /></Field>
            <Field label="Tags" hint="comma-separated"><Input name="tags" placeholder="College friends" /></Field>
            <Field label="Plus-ones allowed"><Input name="max_plus_ones" type="number" min={0} defaultValue={0} /></Field>
          </div>
          <Field label="People" hint="One per line: First Last, email, phone, child">
            <Textarea name="members" required placeholder={"John Smith, john@mail.com, (212) 555-0142\nLucy Smith, child"} />
          </Field>
          <SubmitButton>Add</SubmitButton>
        </ActionForm>
      </div>
      <div>
        <h3 className="mb-3 font-semibold">Import from Excel / CSV</h3>
        <CsvImport eventId={eventId} />
      </div>
    </div>
  );

  return (
    <GuestList
      eventId={eventId}
      guests={guests}
      sessions={sessions}
      mealOptions={event.meal_options ?? []}
      constraints={(constraints ?? []) as SeatingConstraintRow[]}
      tableOf={tableOf}
      lastMessage={last}
      canEdit={canEdit}
      rsvpBase={`${env.appUrl()}/${event.slug}?i=`}
      finalCount={{ due: event.final_count_due, count: event.final_count, at: event.final_count_at }}
      addPanel={addPanel}
    />
  );
}
