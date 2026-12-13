import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { eventWindow, icsFile } from "@/lib/invitation";
import type { EventRow, SessionRow } from "@/lib/types";
import { invitedSessionIds, publicSessions, sessionsForGuests } from "@/lib/sessions";

/** "Add to calendar" file for Apple Calendar and Outlook. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("*").eq("slug", slug).neq("status", "archived").maybeSingle<EventRow>();
  if (!event) return new Response("Not found", { status: 404 });
  const { data: sessions } = await sb.from("event_sessions").select("*").eq("event_id", event.id).order("sort").order("starts_at");
  // A personal link (?i=token) covers that invitation's events; otherwise only the events open to everyone.
  const token = new URL(req.url).searchParams.get("i");
  const { data: hh } = token
    ? await sb.from("households").select("guests(session_invites(session_id))").eq("event_id", event.id).eq("token", token).maybeSingle()
    : { data: null };
  const all = (sessions ?? []) as SessionRow[];
  const sess = hh
    ? sessionsForGuests(all, (hh.guests as { session_invites: { session_id: string }[] }[]).map((g) => ({ invited: invitedSessionIds(all, g.session_invites.map((i) => i.session_id)) })))
    : publicSessions(all);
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
