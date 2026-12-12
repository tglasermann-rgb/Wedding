import { requireEvent } from "@/lib/auth";
import { parseSections } from "@/lib/site/schema";
import { resolveStyle } from "@/lib/site/templates";
import type { SessionRow } from "@/lib/types";
import { SiteEditor } from "./site-editor";
import { safeTimeZone } from "@/lib/timezone";

export default async function SitePage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "website" });
  const [{ data: site }, { data: sessions }] = await Promise.all([
    supabase.from("event_sites").select("*").eq("event_id", eventId).maybeSingle(),
    supabase.from("event_sessions").select("*").eq("event_id", eventId).order("sort").order("starts_at"),
  ]);
  const s = resolveStyle(site?.theme_id, site?.style);
  return (
    <SiteEditor
      eventId={eventId}
      canEdit={canEdit}
      event={{ slug: event.slug, title: event.title, hosts: event.hosts, date: event.event_date, timezone: safeTimeZone(event.timezone), locale: event.locale, rsvpDeadline: event.rsvp_deadline, active: event.status === "active" }}
      sessions={(sessions ?? []) as SessionRow[]}
      initial={{
        templateId: s.template.id, published: site?.published ?? false, sections: parseSections(site?.sections),
        style: { palette: s.palette, headingFont: s.headingFont, bodyFont: s.bodyFont, overlay: s.overlay, logoUrl: s.logoUrl },
      }}
    />
  );
}
