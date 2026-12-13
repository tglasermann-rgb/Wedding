import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";
import { eventWindow, googleCalendarUrl, resolveInvitation, type ResolvedInvitation } from "./invitation";
import { parseSections } from "./site/schema";
import type { EventRow, SessionRow } from "./types";
import type { InviteData } from "@/components/invite/invitation";
import { safeTimeZone } from "@/lib/timezone";
import { invitedSessionIds, publicSessions, sessionsForGuests } from "@/lib/sessions";

export interface LoadedInvitation {
  event: EventRow;
  inv: ResolvedInvitation;
  data: InviteData;
  sitePublished: boolean;
}

const fmtDate = (event: EventRow, start: Date | null) => {
  const locale = event.locale || "en-US";
  if (start) return start.toLocaleDateString(locale, { timeZone: safeTimeZone(event.timezone), weekday: "long", month: "long", day: "numeric", year: "numeric" });
  if (event.event_date) return new Date(event.event_date + "T12:00:00").toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return "";
};

/**
 * Everything the invitation page, the editor preview and the invitation email need.
 * `sb` must be able to read the event (service role for guests, the member's client in the dashboard).
 */
export async function loadInvitation(sb: SupabaseClient, where: { slug: string } | { eventId: string }, token?: string | null): Promise<LoadedInvitation | null> {
  let q = sb.from("events").select("*").neq("status", "archived");
  q = "slug" in where ? q.eq("slug", where.slug) : q.eq("id", where.eventId);
  const { data: event } = await q.maybeSingle<EventRow>();
  if (!event) return null;

  const [{ data: site }, { data: sessions }, hh] = await Promise.all([
    sb.from("event_sites").select("published,sections,invitation,style").eq("event_id", event.id).maybeSingle(),
    sb.from("event_sessions").select("*").eq("event_id", event.id).order("sort").order("starts_at"),
    token ? sb.from("households").select("name,token,guests(session_invites(session_id))").eq("event_id", event.id).eq("token", token).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const all = (sessions ?? []) as SessionRow[];
  const members = ((hh.data as { guests?: { session_invites: { session_id: string }[] }[] } | null)?.guests ?? [])
    .map((g) => ({ invited: invitedSessionIds(all, g.session_invites.map((i) => i.session_id)) }));
  // An invitation shows its own events; without one, only the events open to everyone (the hosts' editor sees all).
  const sess = hh.data ? sessionsForGuests(all, members) : "eventId" in where ? all : publicSessions(all);
  const inv = resolveInvitation(site?.invitation, event, siteLogo(site?.style));
  const app = env.appUrl();
  const main = sess.find((s) => s.starts_at) ?? sess[0] ?? null;
  const start = main?.starts_at ? new Date(main.starts_at) : null;
  const hero = parseSections(site?.sections).find((s) => s.type === "hero");
  const photoUrl = hero && "imageUrl" in hero && hero.imageUrl ? hero.imageUrl : null;
  const household = hh.data as { name: string; token: string } | null;
  const win = eventWindow(event.event_date, sess);
  const location = [main?.venue_name, main?.address].filter(Boolean).join(", ");
  const hosts = event.hosts || event.title;

  return {
    event,
    inv,
    sitePublished: !!site?.published,
    data: {
      guestName: household?.name ?? null,
      hosts,
      title: event.title,
      dateText: fmtDate(event, start),
      timeText: start ? start.toLocaleTimeString(event.locale || "en-US", { timeZone: safeTimeZone(event.timezone), hour: "numeric", minute: "2-digit" }) : "",
      venue: main?.venue_name ?? "",
      address: main?.address ?? "",
      mapUrl: main?.map_url || (location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}` : null),
      photoUrl,
      rsvpUrl: site?.published ? `${app}/${event.slug}${household ? `?i=${household.token}` : ""}#rsvp` : null,
      siteUrl: site?.published ? `${app}/${event.slug}${household ? `?i=${household.token}` : ""}` : null,
      googleCalUrl: win ? googleCalendarUrl({ title: `${hosts} — ${event.title}`, ...win, location, details: `${app}/${event.slug}` }) : null,
      icsUrl: win ? `${app}/api/ics/${event.slug}${household ? `?i=${household.token}` : ""}` : null,
      replyBy: event.rsvp_deadline ? new Date(event.rsvp_deadline + "T12:00:00").toLocaleDateString(event.locale || "en-US", { month: "long", day: "numeric" }) : null,
    },
  };
}

export const inviteUrl = (slug: string, token?: string | null) => `${env.appUrl()}/${slug}/invite${token ? `?i=${token}` : ""}`;
/** The envelope picture. `forEmail` drops its backdrop so it sits on the email's own background, also in dark mode. */
export const envelopeImageUrl = (slug: string, token: string | null | undefined, v: string, forEmail = false) =>
  `${env.appUrl()}/api/envelope/${slug}?${token ? `i=${token}&` : ""}v=${v}${forEmail ? "&bg=none" : ""}`;

/** The website logo as an absolute URL (site paths like /clients/x.png are made absolute), or "". */
export function siteLogo(style: unknown): string {
  const u = (style as { logoUrl?: unknown } | null)?.logoUrl;
  if (typeof u !== "string" || !u) return "";
  if (u.startsWith("https://")) return u;
  return /^\/(?!\/)/.test(u) ? `${env.appUrl()}${u}` : "";
}
