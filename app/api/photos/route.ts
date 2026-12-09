import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanName, isEventPhotoPath, MAX_FILES_PER_REQUEST, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_EVENT, PHOTO_BUCKET, photoExt } from "@/lib/photos";

/**
 * Guest photo uploads, in two steps so the image bytes never pass through this
 * function (Vercel caps request bodies at ~4.5 MB):
 *   1. "sign": validate the event's photo token and each file, return signed upload URLs.
 *   2. "confirm": after the browser uploaded to Storage, record the photos that really exist.
 */
const signSchema = z.object({
  step: z.literal("sign"),
  token: z.string().min(6).max(64),
  files: z.array(z.object({ type: z.string().max(100), name: z.string().max(300).default(""), size: z.number().int().positive() })).min(1).max(MAX_FILES_PER_REQUEST),
});
const confirmSchema = z.object({
  step: z.literal("confirm"),
  token: z.string().min(6).max(64),
  name: z.string().max(200).optional(),
  photos: z.array(z.object({ path: z.string().max(200), width: z.number().int().positive().max(20000).optional(), height: z.number().int().positive().max(20000).optional() })).min(1).max(MAX_FILES_PER_REQUEST),
});

const bad = (message: string, status = 400) => NextResponse.json({ ok: false, message }, { status });

async function eventFor(token: string) {
  const sb = createAdminClient();
  const { data } = await sb.from("events").select("id, status, photos_enabled").eq("photo_token", token).maybeSingle<{ id: string; status: string; photos_enabled: boolean }>();
  return { sb, event: data && data.status !== "archived" && data.photos_enabled ? data : null };
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch { return bad("Invalid request."); }
  const step = (body as { step?: string } | null)?.step;

  if (step === "sign") {
    const p = signSchema.safeParse(body);
    if (!p.success) return bad("Please choose up to 10 photos.");
    const { sb, event } = await eventFor(p.data.token);
    if (!event) return bad("This photo album isn’t accepting uploads.", 404);
    const { count } = await sb.from("photos").select("id", { count: "exact", head: true }).eq("event_id", event.id);
    if ((count ?? 0) + p.data.files.length > MAX_PHOTOS_PER_EVENT) return bad("The album is full.", 409);

    const uploads = [];
    for (const f of p.data.files) {
      const ext = photoExt(f.type, f.name);
      if (!ext) return bad(`“${f.name || "That file"}” isn’t a photo we can take (JPG, PNG, WebP or HEIC).`);
      if (f.size > MAX_PHOTO_BYTES) return bad(`“${f.name || "That photo"}” is larger than 15 MB.`);
      const path = `${event.id}/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await sb.storage.from(PHOTO_BUCKET).createSignedUploadUrl(path);
      if (error || !data) return bad("Couldn’t start the upload. Please try again.", 500);
      uploads.push({ path: data.path, token: data.token });
    }
    return NextResponse.json({ ok: true, uploads });
  }

  if (step === "confirm") {
    const p = confirmSchema.safeParse(body);
    if (!p.success) return bad("Invalid request.");
    const { sb, event } = await eventFor(p.data.token);
    if (!event) return bad("This photo album isn’t accepting uploads.", 404);
    const name = cleanName(p.data.name) || null;

    const rows = [];
    for (const ph of p.data.photos) {
      if (!isEventPhotoPath(event.id, ph.path)) continue;
      const { data: exists } = await sb.storage.from(PHOTO_BUCKET).exists(ph.path);
      if (exists) rows.push({ event_id: event.id, path: ph.path, uploader_name: name, width: ph.width ?? null, height: ph.height ?? null });
    }
    if (!rows.length) return bad("We didn’t receive those photos. Please try again.");
    const { error } = await sb.from("photos").insert(rows);
    if (error) return bad("Couldn’t save your photos. Please try again.", 500);
    return NextResponse.json({ ok: true, saved: rows.length });
  }

  return bad("Invalid request.");
}
