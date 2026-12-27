import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env";
import { rsvpLink } from "../data";
import type { EventRow } from "../types";
import { emailColors, invHash } from "../invitation";
import { envelopeImageUrl, loadInvitation } from "../invitation-data";
import { buildEmailHtml, buildEnvelopeEmailHtml, emailPlainText } from "./email-html";
import { emailLook } from "./email-look";
import { renderTemplate } from "./render-template";

/**
 * Builds a test email exactly as the chosen invitation (household) would get it from a real send:
 * the host's own subject and words with every {{variable}} filled in, in the envelope or letter layout.
 * Without a token, the event's first invitation is used. Links aren't tracked and nothing is logged.
 */
export async function buildTestEmail(
  sb: SupabaseClient,
  event: EventRow,
  p: { subject: string; body: string; layout: "envelope" | "letter"; token?: string },
): Promise<{ ok: true; subject: string; html: string; text: string; household: string | null } | { ok: false; message: string }> {
  let hq = sb.from("households").select("id,name,token").eq("event_id", event.id);
  hq = p.token ? hq.eq("token", p.token) : hq.order("created_at").limit(1);
  const { data: hh } = await hq.maybeSingle<{ id: string; name: string; token: string }>();
  if (p.token && !hh) return { ok: false, message: "That invitation isn't in this event any more. Reload the page and pick another." };
  const { data: g } = hh
    ? await sb.from("guests").select("first_name,last_name").eq("household_id", hh.id).order("is_child").order("created_at").limit(1).maybeSingle<{ first_name: string; last_name: string | null }>()
    : { data: null };

  const app = env.appUrl();
  const d = await loadInvitation(sb, { eventId: event.id }, hh?.token);
  if (!d) return { ok: false, message: "Event not found." };
  const vars = {
    first_name: g?.first_name, last_name: g?.last_name, household: hh?.name,
    event_title: event.title, hosts: event.hosts ?? event.title,
    event_date: d.eventDate,
    rsvp_link: hh ? rsvpLink(app, event.slug, hh.token) : `${app}/${event.slug}`,
    site_link: `${app}/${event.slug}`,
    invite_link: `${app}/${event.slug}/invite${hh ? `?i=${hh.token}` : ""}`,
  };
  const body = renderTemplate(p.body, vars);
  const subject = `[Test] ${renderTemplate(p.subject || event.title, vars)}`;
  const same = (u: string) => u;
  const pixelUrl = `${app}/icons/icon-192.png`;

  let html: string;
  if (p.layout === "envelope") {
    html = buildEnvelopeEmailHtml({
      hosts: d.data.hosts, envelopeUrl: envelopeImageUrl(event.slug, hh?.token ?? null, invHash(d.inv), true), inviteUrl: vars.invite_link,
      dateText: d.data.dateText, venue: d.data.venue, message: body, ...emailColors(d.inv), trackClick: same, pixelUrl,
    });
  } else {
    const { data: site } = await sb.from("event_sites").select("theme_id, style").eq("event_id", event.id).maybeSingle<{ theme_id: string | null; style: unknown }>();
    html = buildEmailHtml({ title: event.hosts ?? event.title, bodyText: body, ctaUrl: vars.rsvp_link, trackClick: same, pixelUrl, ...emailLook(site, app) });
  }
  const hosts = p.layout === "envelope" ? d.data.hosts : event.hosts ?? event.title;
  const text = emailPlainText({
    heading: p.layout === "envelope" ? `You're invited — ${hosts}` : hosts, hosts,
    details: p.layout === "envelope" ? [d.data.dateText, d.data.venue].filter(Boolean).join(" · ") : "",
    message: body, linkLabel: p.layout === "envelope" ? "Open your invitation" : "RSVP",
    link: p.layout === "envelope" ? vars.invite_link : vars.rsvp_link, unsubscribeUrl: "",
  });
  return { ok: true, subject, html, text, household: hh?.name ?? null };
}
