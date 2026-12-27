import { PLAN_SEAT_SELECT, asPlanSeats, tableLabels } from "@/lib/seating-plans";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseSections } from "@/lib/site/schema";
import { fontsHref, fontStack, resolveStyle, styleVars } from "@/lib/site/templates";
import type { EventRow, RsvpStatus, SessionRow } from "@/lib/types";
import { SiteSections, type RsvpData } from "@/components/site/sections";
import type { EntryPassData } from "@/components/site/entry-pass";
import { env } from "@/lib/env";
import { smsNumber } from "@/lib/messaging/sms-text";
import { passUrl } from "@/lib/pass";
import { qrSvg } from "@/lib/qr";
import { safeTimeZone } from "@/lib/timezone";
import { invitedSessionIds, publicSessions, sessionsForGuests } from "@/lib/sessions";

const loadEvent = cache(async (slug: string) => {
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("*").eq("slug", slug).neq("status", "archived").maybeSingle<EventRow>();
  if (!event) return null;
  const [{ data: site }, { data: sessions }] = await Promise.all([
    sb.from("event_sites").select("*").eq("event_id", event.id).maybeSingle(),
    sb.from("event_sessions").select("*").eq("event_id", event.id).order("sort").order("starts_at"),
  ]);
  return { event, site, sessions: (sessions ?? []) as SessionRow[] };
});

async function loadRsvp(eventId: string, token: string, mealOptions: string[], sessions: SessionRow[], hosts: string): Promise<RsvpData | null> {
  const sb = createAdminClient();
  const { data: hh } = await sb.from("households")
    .select("id, name, token, max_plus_ones, guests(id, first_name, last_name, dietary, meal, is_plus_one, created_at, phone, sms_opt_out, sms_consent_at, rsvp_responses(session_id,status), session_invites(session_id))")
    .eq("token", token).eq("event_id", eventId).maybeSingle();
  if (!hh) return null;
  const guests = (hh.guests as { id: string; first_name: string; last_name: string | null; dietary: string | null; meal: string | null; is_plus_one: boolean; created_at: string; phone: string | null; sms_opt_out: boolean; sms_consent_at: string | null; rsvp_responses: { session_id: string; status: RsvpStatus }[]; session_invites: { session_id: string }[] }[])
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const [{ data: questions }, { data: answers }] = await Promise.all([
    sb.from("rsvp_questions").select("id,label,kind,options").eq("event_id", eventId).order("sort"),
    sb.from("rsvp_answers").select("question_id,guest_id,value").in("guest_id", guests.map((g) => g.id)),
  ]);
  return {
    token: hh.token, householdName: hh.name,
    plusOnesLeft: hh.max_plus_ones - guests.filter((g) => g.is_plus_one).length,
    guests: guests.map((g) => ({
      id: g.id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), dietary: g.dietary ?? "", meal: g.meal ?? "",
      statuses: Object.fromEntries(g.rsvp_responses.map((r) => [r.session_id, r.status])),
      sessions: invitedSessionIds(sessions, g.session_invites.map((i) => i.session_id)),
    })),
    questions: (questions ?? []) as RsvpData["questions"],
    mealOptions: mealOptions ?? [],
    answers: Object.fromEntries((answers ?? []).map((a) => [`${a.question_id}:${a.guest_id}`, a.value ?? ""])),
    texts: env.twilio() ? textsFor(guests, hosts) : null,
  };
}

/** Whether someone in the household signed up for texts, and the last digits of the number we'd text. */
function textsFor(guests: { phone: string | null; sms_opt_out: boolean; sms_consent_at: string | null }[], hosts: string) {
  const signed = guests.find((g) => g.sms_consent_at && !g.sms_opt_out);
  const phone = (signed ?? guests.find((g) => smsNumber(g.phone) && !g.sms_opt_out))?.phone;
  const n = smsNumber(phone);
  return { hosts, signedUp: !!signed, phoneEnding: n ? n.slice(-4) : null };
}

/** QR pass (when the event uses QR check-in) and table for a household once anyone in it has said yes. */
async function loadPass(event: EventRow, rsvp: RsvpData): Promise<EntryPassData | null> {
  const coming = rsvp.guests.filter((g) => Object.values(g.statuses).includes("yes"));
  if (!coming.length) return null;
  const sb = createAdminClient();
  const [{ data: seats }, { data: sessions }] = await Promise.all([
    sb.from("seat_assignments").select(PLAN_SEAT_SELECT).in("guest_id", coming.map((g) => g.id)),
    sb.from("event_sessions").select("id,name").eq("event_id", event.id),
  ]);
  const perGuest = tableLabels(asPlanSeats(seats), new Map((sessions ?? []).map((x) => [x.id, x.name])));
  const labels = [...new Set(coming.flatMap((g) => perGuest.get(g.id)?.split(" · ") ?? []))];
  const qr = event.checkin_qr === false ? null : await qrSvg(passUrl(env.appUrl(), event.slug, rsvp.token));
  const table = labels.length ? labels.join(" & ") : null;
  const photosUrl = event.photos_enabled && event.photo_token ? `/p/${event.photo_token}` : null;
  if (!qr && !table && !photosUrl) return null;
  return { qr, names: coming.map((g) => g.name.split(" ")[0]), table, photosUrl };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await loadEvent(slug);
  if (!d) return {};
  const sections = parseSections(d.site?.sections);
  const hero = sections.find((s) => s.type === "hero" && s.imageUrl) ?? sections.find((s) => (s.type === "banner" || s.type === "split") && s.imageUrl);
  return {
    title: d.event.hosts ? `${d.event.hosts} — ${d.event.title}` : d.event.title,
    openGraph: { title: d.event.title, images: hero && "imageUrl" in hero && hero.imageUrl ? [hero.imageUrl] : [] },
    robots: { index: false },
  };
}

export default async function EventSite({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ i?: string; preview?: string }> }) {
  const { slug } = await params;
  const { i: token, preview } = await searchParams;
  const d = await loadEvent(slug);
  if (!d) notFound();

  let canPreview = false;
  if (preview) {
    const sb = await createClient();
    const { data } = await sb.rpc("is_event_member", { eid: d.event.id });
    canPreview = data === true;
  }
  const style = resolveStyle(d.site?.theme_id, d.site?.style);
  if (!d.site?.published && !canPreview) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8 text-center" style={{ ...styleVars(style), background: "var(--site-bg)", color: "var(--site-fg)" } as React.CSSProperties}>
        <link rel="stylesheet" href={fontsHref([style.headingFont])} precedence="site-fonts" />
        <div>
          <h1 className="text-5xl" style={{ fontFamily: fontStack(style.headingFont) }}>{d.event.hosts ?? d.event.title}</h1>
          <p className="mt-4 opacity-70">Coming soon…</p>
        </div>
      </main>
    );
  }

  const rsvp = token ? await loadRsvp(d.event.id, token, d.event.meal_options, d.sessions, d.event.hosts ?? d.event.title) : null;
  // A personal link shows that invitation's events; everyone else sees only the events open to all guests.
  const sessions = rsvp ? sessionsForGuests(d.sessions, rsvp.guests.map((g) => ({ invited: g.sessions })))
    : canPreview ? d.sessions : publicSessions(d.sessions);
  const pass = rsvp ? await loadPass(d.event, rsvp) : null;
  return (
    <SiteSections
      event={{ slug, title: d.event.title, hosts: d.event.hosts, date: d.event.event_date, timezone: safeTimeZone(d.event.timezone), locale: d.event.locale, rsvpDeadline: d.event.rsvp_deadline, active: d.event.status === "active" }}
      sessions={sessions}
      sections={parseSections(d.site?.sections).filter((s) => !s.hidden)}
      style={style}
      rsvp={rsvp}
      invalidToken={!!token && !rsvp}
      pass={pass}
    />
  );
}
