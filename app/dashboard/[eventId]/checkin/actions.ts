"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";

const ids = z.array(z.string().uuid()).min(1).max(50);

/** Marks guests as arrived (or undoes it). Returns the timestamp written. */
export async function setCheckedIn(eventId: string, guestIds: string[], on: boolean): Promise<{ ok: boolean; at: string | null; message?: string }> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "checkin" });
    const at = on ? new Date().toISOString() : null;
    const { error } = await supabase.from("guests").update({ checked_in_at: at }).eq("event_id", eventId).in("id", ids.parse(guestIds));
    if (error) return { ok: false, at: null, message: error.message };
    revalidatePath(`/dashboard/${eventId}`);
    return { ok: true, at };
  } catch (e) {
    return { ok: false, at: null, message: e instanceof Error ? e.message : "Couldn’t save the check-in." };
  }
}
