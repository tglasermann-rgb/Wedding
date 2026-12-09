import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { eventWindow, icsFile } from "@/lib/invitation";
import type { EventRow, SessionRow } from "@/lib/types";

/** "Add to calendar" file for Apple Calendar and Outlook. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("*").eq("slug", slug).neq("status", "archived").maybeSingle<EventRow>();
  if (!event) return new Response("Not found", { status: 404 });
  const { data: sessions } = await sb.from("event_sessions").select("*").eq("event_id", event.id).order("sort").order("starts_at");
  const sess = (sessions ?? []) as SessionRow[];
  const win = eventWindow(event.event_date, sess);
  if (!win) return new Response("This event has no date yet", { status: 404 });
  const main = sess.find((s) => s.starts_at) ?? sess[0];
  const url = `${env.appUrl()}/${slug}`;
  const body = icsFile({
    uid: `${event.id}@celebrate.host`, title: `${event.hosts || event.title} — ${event.title}`, ...win,
    location: [main?.venue_name, main?.address].filter(Boolean).join(", "), details: url, url,
  });
  return new Response(body, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${slug}.ics"`, "Cache-Control": "public, max-age=300" },
  });
}
