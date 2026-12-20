"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { eventsFor, groupHouseholds, matchEvents, normalizePhone, type ImportRow } from "@/lib/guests/import";
import { invitationGuests, invitationName, newInvitationSchema, plusOnesFor, type NewInvitation } from "@/lib/guests/invitation";
import type { ActionState } from "@/components/action-form";

const path = (id: string) => `/dashboard/${id}/guests`;

async function checkGuestLimit(sb: Awaited<ReturnType<typeof requireEvent>>["supabase"], eventId: string, max: number, adding: number) {
  const { count } = await sb.from("guests").select("id", { count: "exact", head: true }).eq("event_id", eventId);
  if ((count ?? 0) + adding > max) throw new Error(`Your plan allows ${max} guests (you have ${count}).`);
}

/** New invitation: one person, a couple or a family — one email and one phone for the whole invitation. */
export async function addInvitation(eventId: string, input: NewInvitation, sessionIds: string[] = []): Promise<ActionState> {
  try {
    const { supabase, event } = await requireEvent(eventId, { edit: true, area: "guests" });
    const p = newInvitationSchema.safeParse(input);
    if (!p.success) return { ok: false, message: p.error.issues[0].message };
    const v = p.data;
    const phone = v.phone?.trim() ? normalizePhone(v.phone) : null;
    if (v.phone?.trim() && !phone) return { ok: false, message: "That phone number doesn't look right — include the country code, e.g. +57 300 123 4567." };
    const people = invitationGuests(v);
    await checkGuestLimit(supabase, eventId, event.limits.max_guests, people.length);
    const name = v.name?.trim() || invitationName(v);
    const { data: hh, error } = await supabase.from("households").insert({
      event_id: eventId, name, side: v.side?.trim() || null, tags: v.tags ?? [], max_plus_ones: plusOnesFor(v),
    }).select("id").single();
    if (error) throw error;
    // The invitation's email and phone live on its first person.
    const rows = people.map((g, i) => ({ ...g, event_id: eventId, household_id: hh.id, email: i === 0 ? v.email || null : null, phone: i === 0 ? phone : null }));
    const { data: added, error: gErr } = await supabase.from("guests").insert(rows).select("id");
    if (gErr) { await supabase.from("households").delete().eq("id", hh.id); throw gErr; }
    // Events only some guests are invited to, ticked in the form.
    if (sessionIds.length && added?.length) {
      const { error: iErr } = await supabase.from("session_invites").insert(
        sessionIds.flatMap((session_id) => added.map((g) => ({ session_id, guest_id: g.id, event_id: eventId }))));
      if (iErr) return { ok: false, message: `“${name}” was added, but not to the chosen events: ${iErr.message}` };
    }
    revalidatePath(path(eventId));
    const plus = plusOnesFor(v) ? " + a plus one" : "";
    return { ok: true, message: `“${name}” added (${people.length} ${people.length === 1 ? "person" : "people"}${plus}).` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

const invitationUpdate = z.object({
  name: z.string().trim().min(1, "The invitation needs a name").max(160).optional(),
  email: z.string().trim().toLowerCase().email("That email doesn't look right").or(z.literal("")).optional(),
  phone: z.string().max(40).optional(),
  side: z.string().max(60).optional(),
  tags: z.array(z.string().min(1).max(40)).max(30).optional(),
  notes: z.string().max(2000).optional(),
  max_plus_ones: z.number().int().min(0).max(10).optional(),
});

/** Edit an invitation: its name, its single email / phone (kept on its first person), side, tags and notes. */
export async function updateInvitation(eventId: string, householdId: string, input: z.input<typeof invitationUpdate>): Promise<ActionState> {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  const p = invitationUpdate.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const { email, phone, ...hh } = p.data;
  const patch: Record<string, unknown> = { ...hh };
  if (hh.side !== undefined) patch.side = hh.side.trim() || null;
  if (hh.notes !== undefined) patch.notes = hh.notes.trim() || null;
  if (Object.keys(patch).length) {
    const { error } = await supabase.from("households").update(patch).eq("id", householdId).eq("event_id", eventId);
    if (error) return { ok: false, message: error.message };
  }
  if (email !== undefined || phone !== undefined) {
    const { data: people } = await supabase.from("guests").select("id").eq("household_id", householdId).eq("event_id", eventId).order("created_at");
    const first = people?.[0];
    if (!first) return { ok: false, message: "This invitation has no people." };
    const contact: Record<string, string | null> = {};
    if (email !== undefined) contact.email = email || null;
    if (phone !== undefined) {
      const n = phone.trim() ? normalizePhone(phone) : null;
      if (phone.trim() && !n) return { ok: false, message: "That phone number doesn't look right — include the country code, e.g. +57 300 123 4567." };
      contact.phone = n;
    }
    const { error } = await supabase.from("guests").update(contact).eq("id", first.id);
    if (error) return { ok: false, message: error.message };
    const others = (people ?? []).slice(1).map((x) => x.id);
    const clear = Object.fromEntries(Object.keys(contact).map((k) => [k, null]));
    if (others.length) await supabase.from("guests").update(clear).in("id", others);
  }
  revalidatePath(path(eventId));
  return { ok: true };
}

/** Add someone to an existing invitation (e.g. a child, or a new partner). */
export async function addPerson(eventId: string, householdId: string, input: { first_name: string; last_name?: string; is_child?: boolean }): Promise<ActionState> {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "guests" });
  const first = input.first_name.trim();
  if (!first) return { ok: false, message: "Add a first name" };
  try { await checkGuestLimit(supabase, eventId, event.limits.max_guests, 1); } catch (e) { return { ok: false, message: (e as Error).message }; }
  const { error } = await supabase.from("guests").insert({
    event_id: eventId, household_id: householdId, first_name: first.slice(0, 60), last_name: input.last_name?.trim().slice(0, 80) || null, is_child: !!input.is_child,
  });
  revalidatePath(path(eventId));
  return error ? { ok: false, message: error.message } : { ok: true };
}

/** Delete a whole invitation and everyone on it. */
export async function deleteInvitation(eventId: string, householdId: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  await supabase.from("households").delete().eq("id", householdId).eq("event_id", eventId);
  revalidatePath(path(eventId));
}

export async function importGuests(eventId: string, rows: ImportRow[]): Promise<ActionState> {
  try {
    const { supabase, event } = await requireEvent(eventId, { edit: true, area: "guests" });
    await checkGuestLimit(supabase, eventId, event.limits.max_guests, rows.length);
    const { data: existing } = await supabase.from("households").select("id,name").eq("event_id", eventId);
    const byName = new Map((existing ?? []).map((h) => [h.name.trim().toLowerCase(), h.id]));
    // Only events with a guest list need rows; events open to everyone already include them.
    const { data: sessions } = await supabase.from("event_sessions").select("id,name,invite_all").eq("event_id", eventId);
    const chosen = new Set((sessions ?? []).filter((x) => !x.invite_all).map((x) => x.id));
    let created = 0, guests = 0, invites = 0;
    for (const h of groupHouseholds(rows)) {
      let id = byName.get(h.name.trim().toLowerCase());
      if (!id) {
        const { data, error } = await supabase.from("households")
          .insert({ event_id: eventId, name: h.name, side: h.side, tags: h.tags, max_plus_ones: h.plus_ones }).select("id").single();
        if (error) throw error;
        id = data.id; created++;
      }
      // One email and one phone per invitation: the first ones found in the sheet, kept on its first person.
      const email = h.guests.find((g) => g.email)?.email ?? null;
      const phone = h.guests.find((g) => g.phone)?.phone ?? null;
      const { data: added, error } = await supabase.from("guests").insert(h.guests.map((g, i) => ({
        event_id: eventId, household_id: id, first_name: g.first_name, last_name: g.last_name, is_child: g.is_child,
        email: i === 0 ? email : null, phone: i === 0 ? phone : null,
      }))).select("id");
      if (error) throw error;
      // The "events" column: who is invited to which event.
      const rowsToInvite = h.guests.flatMap((g, i) => {
        const gid = added?.[i]?.id;
        if (!gid) return [];
        return matchEvents(eventsFor(g, h), sessions ?? []).ids.filter((sid) => chosen.has(sid)).map((session_id) => ({ session_id, guest_id: gid, event_id: eventId }));
      });
      if (rowsToInvite.length) {
        const { error: iErr } = await supabase.from("session_invites").upsert(rowsToInvite, { ignoreDuplicates: true });
        if (iErr) throw iErr;
        invites += rowsToInvite.length;
      }
      guests += h.guests.length;
    }
    revalidatePath(path(eventId));
    return { ok: true, message: `Imported ${guests} people into ${created} new invitations.${invites ? ` Added ${invites} event invitations.` : ""}` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

const guestUpdate = z.object({
  id: z.string().uuid(),
  first_name: z.string().min(1).optional(),
  last_name: z.string().nullable().optional(),
  email: z.string().email().nullable().optional().or(z.literal("").transform(() => null)),
  phone: z.string().nullable().optional(),
  dietary: z.string().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  is_child: z.boolean().optional(),
  tags: z.array(z.string().min(1).max(40)).max(30).optional(),
  needs: z.array(z.string().min(1).max(40)).max(20).optional(),
});

export async function updateGuest(eventId: string, input: z.input<typeof guestUpdate>): Promise<ActionState> {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  const p = guestUpdate.safeParse(input);
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const { id, ...patch } = p.data;
  if (patch.phone !== undefined) {
    const n = patch.phone ? normalizePhone(patch.phone) : null;
    if (patch.phone && !n) return { ok: false, message: "Invalid phone number" };
    patch.phone = n;
  }
  const { error } = await supabase.from("guests").update(patch).eq("id", id).eq("event_id", eventId);
  revalidatePath(path(eventId));
  return error ? { ok: false, message: error.message } : { ok: true };
}

export async function setRsvp(eventId: string, guestId: string, sessionId: string, status: "pending" | "yes" | "no" | "maybe") {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  await supabase.from("rsvp_responses").upsert({
    guest_id: guestId, session_id: sessionId, event_id: eventId, status, channel: "admin", responded_at: new Date().toISOString(),
  });
  revalidatePath(path(eventId));
}

/** Invite people to (or take them off) an event that's only for chosen guests. */
export async function setInvites(eventId: string, sessionId: string, guestIds: string[], invited: boolean): Promise<ActionState> {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  const ids = z.array(z.string().uuid()).max(5000).parse(guestIds);
  if (!ids.length) return { ok: true };
  const { error } = invited
    ? await supabase.from("session_invites").upsert(ids.map((guest_id) => ({ session_id: sessionId, guest_id, event_id: eventId })), { ignoreDuplicates: true })
    : await supabase.from("session_invites").delete().eq("session_id", sessionId).eq("event_id", eventId).in("guest_id", ids);
  revalidatePath(path(eventId));
  revalidatePath(`/dashboard/${eventId}`);
  return error ? { ok: false, message: error.message } : { ok: true };
}

export async function deleteGuest(eventId: string, guestId: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  await supabase.from("guests").delete().eq("id", guestId).eq("event_id", eventId);
  // drop now-empty households
  const { data: empty } = await supabase.from("households").select("id, guests(id)").eq("event_id", eventId);
  const ids = (empty ?? []).filter((h) => !(h.guests as unknown[]).length).map((h) => h.id);
  if (ids.length) await supabase.from("households").delete().in("id", ids);
  revalidatePath(path(eventId));
}

/** Lock in the final head count for the caterer and venue. */
export async function confirmFinalCount(eventId: string, count: number | null) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
  await supabase.from("events").update({ final_count: count, final_count_at: count === null ? null : new Date().toISOString() }).eq("id", eventId);
  revalidatePath(path(eventId));
  revalidatePath(`/dashboard/${eventId}`);
}

// ---------- duplicates and trash ----------

const uuid = z.string().uuid();

/** Merge `dropId` into `keepId` (answers, events, seats and messages move over). A copy goes to the trash. */
export async function mergeGuests(eventId: string, keepId: string, dropId: string): Promise<ActionState> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
    const { error } = await supabase.rpc("merge_guests", { keep_id: uuid.parse(keepId), drop_id: uuid.parse(dropId) });
    if (error) return { ok: false, message: error.message };
    revalidatePath(`/dashboard/${eventId}`, "layout");
    return { ok: true, message: "Merged. You can undo it from Recently deleted." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Two people who really share a name: stop suggesting them as duplicates. */
export async function markNotDuplicate(eventId: string, a: string, b: string): Promise<ActionState> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
    const [x, y] = [uuid.parse(a), uuid.parse(b)].sort();
    const { error } = await supabase.from("guest_not_duplicates").upsert({ event_id: eventId, guest_a: x, guest_b: y }, { ignoreDuplicates: true });
    if (error) return { ok: false, message: error.message };
    revalidatePath(path(eventId));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/** Put a deleted guest, invitation or merge back. */
export async function restoreFromTrash(eventId: string, trashId: string): Promise<ActionState> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "guests" });
    const { data, error } = await supabase.rpc("restore_from_trash", { tid: uuid.parse(trashId) });
    if (error) return { ok: false, message: error.message };
    revalidatePath(`/dashboard/${eventId}`, "layout");
    return { ok: true, message: `Restored ${data ?? ""}.`.replace(" .", ".") };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}
