import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadGuests, loadSessions } from "@/lib/data";
import { loadActivity } from "@/lib/activity";
import { buildViewerData, isViewerToken } from "@/lib/viewer";
import type { RsvpStatus } from "@/lib/types";
import { invitationDates } from "@/lib/invitation-dates";
import { RsvpViewer } from "./viewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "RSVPs", robots: { index: false, follow: false }, referrer: "no-referrer" };

/** View-only RSVP dashboard for family. The token is the authorisation; nothing here can change an answer. */
export default async function ViewerPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isViewerToken(token)) notFound();
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("id, title, hosts, event_date, timezone, locale, status").eq("viewer_token", token).maybeSingle();
  if (!event || event.status === "archived") notFound();
  const [guests, sessions, activity] = await Promise.all([loadGuests(sb, event.id), loadSessions(sb, event.id), loadActivity(sb, event.id, 15)]);
  const data = buildViewerData(guests, sessions);
  const recent = activity.filter((a) => a.kind === "rsvp").map((a) => ({ name: a.name, status: a.status as RsvpStatus, at: a.at }));
  return <RsvpViewer title={event.hosts ?? event.title} date={invitationDates(event, sessions).short} data={data} recent={recent} />;
}
