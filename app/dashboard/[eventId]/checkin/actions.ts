"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";

const ids = z.array(z.string().uuid()).min(1).max(50);

/**
 * Marks guests as arrived (or undoes it). Returns the timestamp written.
 * With a session, the arrival is for that event of the celebration; without one, it is the general check-in.
 */
export async function setCheckedIn(eventId: string, guestIds: string[], on: boolean, sessionId: string | null = null): Promise<{ ok: boolean; at: string | null; message?: string }> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "checkin" });
    const at = on ? new Date().toISOString() : null;
    const list = ids.parse(guestIds);
    let error;
    if (sessionId) {
      const sid = z.string().uuid().parse(sessionId);
      ({ error } = on
        ? await supabase.from("session_checkins").upsert(list.map((guest_id) => ({ session_id: sid, guest_id, event_id: eventId, checked_in_at: at })))
        : await supabase.from("session_checkins").delete().eq("event_id", eventId).eq("session_id", sid).in("guest_id", list));
    } else {
      ({ error } = await supabase.from("guests").update({ checked_in_at: at }).eq("event_id", eventId).in("id", list));
    }
    if (error) return { ok: false, at: null, message: error.message };
    revalidatePath(`/dashboard/${eventId}`);
    return { ok: true, at };
  } catch (e) {
    return { ok: false, at: null, message: e instanceof Error ? e.message : "Couldn’t save the check-in." };
  }
}

/** Turns the guests' QR entry pass (and the door scanner) on or off for this event. */
export async function setCheckinQr(eventId: string, enabled: boolean) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "checkin" });
  const { error } = await supabase.from("events").update({ checkin_qr: z.boolean().parse(enabled) }).eq("id", eventId);
  if (error) throw new Error(error.message);
  revalidatePath(`/dashboard/${eventId}/checkin`);
}
