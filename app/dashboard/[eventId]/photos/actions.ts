"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { PHOTO_BUCKET } from "@/lib/photos";
import { createAdminClient } from "@/lib/supabase/admin";

const path = (id: string) => `/dashboard/${id}/photos`;
const uuid = z.string().uuid();

export async function setPhotoHidden(eventId: string, photoId: string, hidden: boolean) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "photos" });
  const { error } = await supabase.from("photos").update({ hidden }).eq("event_id", eventId).eq("id", uuid.parse(photoId));
  if (error) throw new Error(error.message);
  revalidatePath(path(eventId));
}

/** Deletes the row (RLS: editors) and then the file. Storage has no select policy for
 * this public bucket, so the file removal uses the service role once access is checked. */
export async function deletePhoto(eventId: string, photoId: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "photos" });
  const { data: photo, error } = await supabase.from("photos").delete().eq("event_id", eventId).eq("id", uuid.parse(photoId)).select("path").maybeSingle();
  if (error) throw new Error(error.message);
  if (photo?.path?.startsWith(`${eventId}/`)) await createAdminClient().storage.from(PHOTO_BUCKET).remove([photo.path]);
  revalidatePath(path(eventId));
}

export async function setPhotosEnabled(eventId: string, enabled: boolean) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "photos" });
  const { error } = await supabase.from("events").update({ photos_enabled: enabled }).eq("id", eventId);
  if (error) throw new Error(error.message);
  revalidatePath(path(eventId));
}
