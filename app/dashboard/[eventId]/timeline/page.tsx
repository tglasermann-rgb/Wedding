import { requireEvent } from "@/lib/auth";
import type { SessionRow, TimelineItemRow } from "@/lib/types";
import { TimelineBoard } from "./board";
import { safeTimeZone } from "@/lib/timezone";

export default async function TimelinePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "timeline" });
  const [{ data: items }, { data: sessions }] = await Promise.all([
    supabase.from("timeline_items").select("*").eq("event_id", eventId).order("day", { nullsFirst: true }).order("start_time"),
    supabase.from("event_sessions").select("*").eq("event_id", eventId).order("sort"),
  ]);
  return (
    <TimelineBoard eventId={eventId} eventDay={event.event_date} timezone={safeTimeZone(event.timezone)} canEdit={canEdit}
      items={(items ?? []) as TimelineItemRow[]} venues={((sessions ?? []) as SessionRow[]).map((s) => s.venue_name).filter((v): v is string => !!v)} />
  );
}
