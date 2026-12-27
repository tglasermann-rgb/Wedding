import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env";
import { loadGuests, rsvpLink } from "../data";
import type { EventRow, MessageRow, MessageStatus, TemplateRow } from "../types";
import { resolveAudience, type Audience } from "./audience";
import { consoleEmailProvider, type EmailProvider } from "./email-provider";
import { buildEmailHtml, buildEnvelopeEmailHtml, emailPlainText } from "./email-html";
import { emailColors, invHash } from "../invitation";
import { envelopeImageUrl, loadInvitation, type LoadedInvitation } from "../invitation-data";
import { emailLook, type EmailLook } from "./email-look";
import { renderTemplate, templateVariables, type TemplateVars } from "./render-template";
import { senderProvider } from "./sender";
import { nextStatus, STATUS_TIMESTAMP } from "./status";
import { sendWhatsAppTemplate } from "./whatsapp";
import { sendSms, smsBody } from "./sms";
import { smsLinks } from "./sms-text";

const MAX_ATTEMPTS = 3;
/** Stop claiming new sends after this long, so the function (maxDuration 60s) never dies mid-batch. */
const TIME_BUDGET_MS = 40_000;
/** A message left in "sending" this long was cut off (the function was killed); it goes back to the queue. */
const STALE_SENDING_MS = 15 * 60_000;

export function emailProvider(): EmailProvider {
  const cfg = env.sender();
  return cfg ? senderProvider(cfg) : consoleEmailProvider;
}

/** Create queued messages for every guest matching the audience. Returns counts. */
export async function enqueue(
  sb: SupabaseClient,
  p: { eventId: string; templateId: string; audience: Audience; campaignId?: string; automationId?: string },
) {
  const { data: tpl } = await sb.from("message_templates").select("*").eq("id", p.templateId).single<TemplateRow>();
  const { data: event } = await sb.from("events").select("*").eq("id", p.eventId).single<EventRow>();
  if (!tpl || !event) throw new Error("Template or event not found");
  if (event.status !== "active") throw new Error("This event isn't active yet. Ask support to activate it.");

  const guests = await loadGuests(sb, p.eventId);
  const { recipients, skippedNoContact } = resolveAudience(guests, p.audience, tpl.channel);

  // Messages the host sent from their own WhatsApp (provider "manual") don't use credits.
  const { count: used } = await sb.from("messages").select("id", { count: "exact", head: true }).eq("event_id", p.eventId)
    .or("provider_message_id.is.null,provider_message_id.neq.manual");
  const remaining = (event.limits?.max_messages ?? 0) - (used ?? 0);
  if (recipients.length > remaining) throw new Error(`Not enough message credits left (${Math.max(remaining, 0)} remaining).`);

  if (recipients.length) {
    const { error } = await sb.from("messages").insert(
      recipients.map(({ guest, to }) => ({
        event_id: p.eventId, guest_id: guest.id, campaign_id: p.campaignId ?? null, automation_id: p.automationId ?? null,
        channel: tpl.channel, to_address: to, template_id: tpl.id, status: "queued",
      })),
    );
    if (error) throw error;
  }
  return { queued: recipients.length, skippedNoContact: skippedNoContact.length };
}

async function varsFor(sb: SupabaseClient, m: MessageRow, event: EventRow): Promise<TemplateVars> {
  const { data: g } = await sb.from("guests").select("first_name,last_name,household:households(name,token)").eq("id", m.guest_id).single();
  const hh = g?.household as unknown as { name: string; token: string } | undefined;
  const app = env.appUrl();
  return {
    first_name: g?.first_name, last_name: g?.last_name, household: hh?.name,
    event_title: event.title, hosts: event.hosts ?? event.title,
    // The dates of this invitation's own events (one day, or first to last), as on its envelope and card.
    event_date: (await invitationFor(sb, event.id, hh?.token ?? null))?.eventDate ?? "",
    rsvp_link: hh ? rsvpLink(app, event.slug, hh.token) : `${app}/${event.slug}`,
    site_link: `${app}/${event.slug}`,
    invite_link: `${app}/${event.slug}/invite${hh ? `?i=${hh.token}` : ""}`,
    token: hh?.token ?? "",
  };
}

/**
 * The hosts' (owners') emails, for Reply-To, so a guest who answers the invitation email writes to the couple
 * and not to the platform. Needs the service-role client (both dispatch callers use it); none on any error.
 */
async function hostEmails(sb: SupabaseClient, eventId: string): Promise<string | undefined> {
  try {
    const { data: rows } = await sb.from("event_members").select("user_id").eq("event_id", eventId).eq("role", "owner").order("created_at");
    const emails = await Promise.all((rows ?? []).map(async (r) => (await sb.auth.admin.getUserById(r.user_id)).data.user?.email));
    const list = [...new Set(emails.filter((e): e is string => Boolean(e)))];
    return list.length ? list.join(", ") : undefined;
  } catch {
    return undefined;
  }
}

const invitations = new Map<string, Promise<LoadedInvitation | null>>();
/**
 * Invitation design + event details for one invitation, loaded once per invitation per dispatch run.
 * With the invitation's token the date and venue are those of the events that invitation is invited to,
 * as on its envelope and invitation page (without it, the first of all the events would be shown to everyone).
 */
function invitationFor(sb: SupabaseClient, eventId: string, token: string | null) {
  const key = `${eventId}:${token ?? ""}`;
  if (!invitations.has(key)) invitations.set(key, loadInvitation(sb, { eventId }, token));
  return invitations.get(key)!;
}

/** Claim and send up to `batch` queued messages. Called by the cron route. */
export async function dispatchQueued(sb: SupabaseClient, batch = 50, budgetMs = TIME_BUDGET_MS) {
  const started = Date.now();
  await requeueStale(sb);
  const { data: claimed, error } = await sb.rpc("claim_messages", { batch });
  if (error) throw error;
  const msgs = (claimed ?? []) as MessageRow[];
  // claim_messages does not touch updated_at; stamp it so a cut-off batch can be found later.
  if (msgs.length) await sb.from("messages").update({ updated_at: new Date().toISOString() }).in("id", msgs.map((m) => m.id));
  invitations.clear();
  const email = emailProvider();
  const wa = env.whatsapp();
  const sms = env.twilio();
  const app = env.appUrl();
  const cache = new Map<string, { event: EventRow; tpl: TemplateRow; look: EmailLook; replyTo?: string }>();
  let sent = 0, failed = 0, released = 0;

  for (const [i, m] of msgs.entries()) {
    if (Date.now() - started > budgetMs) { released = await release(sb, msgs.slice(i)); break; }
    const key = `${m.event_id}:${m.template_id}`;
    if (!cache.has(key)) {
      const [{ data: event }, { data: tpl }, { data: site }] = await Promise.all([
        sb.from("events").select("*").eq("id", m.event_id).single<EventRow>(),
        sb.from("message_templates").select("*").eq("id", m.template_id).single<TemplateRow>(),
        sb.from("event_sites").select("theme_id, style").eq("event_id", m.event_id).maybeSingle<{ theme_id: string | null; style: unknown }>(),
      ]);
      if (event && tpl) cache.set(key, { event, tpl, look: emailLook(site, app), replyTo: tpl.channel === "email" ? await hostEmails(sb, event.id) : undefined });
    }
    const ctx = cache.get(key);
    if (!ctx) { await sb.from("messages").update({ status: "failed", error: "Template was deleted" }).eq("id", m.id); failed++; continue; }

    const vars = await varsFor(sb, m, ctx.event);
    // Texts use the short /i and /r links: every character counts towards one SMS.
    if (m.channel === "sms") Object.assign(vars, smsLinks(app, String(vars.token || "") || null));
    const body = renderTemplate(ctx.tpl.body, vars);
    let result;
    if (m.channel === "email") {
      const subject = renderTemplate(ctx.tpl.subject ?? ctx.event.title, vars);
      const unsubscribeUrl = `${app}/api/t/u/${m.id}`;
      const invite = ctx.tpl.layout === "envelope" ? await invitationFor(sb, ctx.event.id, String(vars.token || "") || null) : null;
      const html = invite
        ? buildEnvelopeEmailHtml({
            hosts: invite.data.hosts,
            envelopeUrl: envelopeImageUrl(ctx.event.slug, String(vars.token || "") || null, invHash(invite.inv), true),
            inviteUrl: String(vars.invite_link),
            dateText: invite.data.dateText,
            venue: invite.data.venue,
            message: body,
            ...emailColors(invite.inv),
            trackClick: (u) => `${app}/api/t/c/${m.id}?u=${encodeURIComponent(u)}`,
            pixelUrl: `${app}/api/t/o/${m.id}`,
            unsubscribeUrl,
          })
        : buildEmailHtml({
        title: ctx.event.hosts ?? ctx.event.title,
        bodyText: body,
        ctaUrl: String(vars.rsvp_link),
        trackClick: (u) => `${app}/api/t/c/${m.id}?u=${encodeURIComponent(u)}`,
        pixelUrl: `${app}/api/t/o/${m.id}`,
        unsubscribeUrl,
        ...ctx.look,
      });
      const hosts = invite?.data.hosts ?? ctx.event.hosts ?? ctx.event.title;
      const text = emailPlainText({
        heading: invite ? `You're invited — ${hosts}` : hosts,
        hosts,
        details: invite ? [invite.data.dateText, invite.data.venue].filter(Boolean).join(" · ") : "",
        message: body,
        linkLabel: invite ? "Open your invitation" : "RSVP",
        link: String(invite ? vars.invite_link : vars.rsvp_link),
        unsubscribeUrl,
      });
      result = await email.send({
        to: m.to_address, subject, html, text, unsubscribeUrl,
        // Replies reach the couple, and guests see their names as the sender when the event has its own campaign.
        replyTo: ctx.replyTo,
        campaignId: ctx.event.sender_campaign_id ?? undefined,
      });
      await sb.from("messages").update({ subject, body }).eq("id", m.id);
    } else if (m.channel === "sms") {
      const text = smsBody(body);
      result = sms
        ? await sendSms(sms, { to: m.to_address, body: text, statusCallback: `${app}/api/webhooks/twilio` })
        : { ok: false, error: "Text messages (Twilio) are not connected", retryable: false };
      await sb.from("messages").update({ body: text }).eq("id", m.id);
    } else if (!wa) {
      result = { ok: false, error: "WhatsApp is not configured", retryable: false };
    } else if (!ctx.tpl.wa_template_name) {
      result = { ok: false, error: "This template has no approved WhatsApp template name", retryable: false };
    } else {
      result = await sendWhatsAppTemplate(wa, {
        to: m.to_address, templateName: ctx.tpl.wa_template_name, language: ctx.tpl.wa_language ?? "en_US",
        bodyParams: templateVariables(ctx.tpl.body).map((v) => String(vars[v] ?? "")),
      });
      await sb.from("messages").update({ body }).eq("id", m.id);
    }

    if (result.ok) {
      sent++;
      await sb.from("messages").update({ status: "sent", sent_at: new Date().toISOString(), provider_message_id: result.providerId ?? null, error: null }).eq("id", m.id);
    } else if (/HTTP 429/.test(result.error ?? "")) {
      // Rate limited: everything after this would be refused too. Put this one and the rest back for the next run.
      released = await release(sb, msgs.slice(i), result.error);
      break;
    } else {
      const retry = result.retryable && m.attempts < MAX_ATTEMPTS;
      if (!retry) failed++;
      await sb.from("messages").update({ status: retry ? "queued" : "failed", error: result.error ?? "Error" }).eq("id", m.id);
    }
  }
  return { claimed: msgs.length, sent, failed, released };
}

/** Put claimed-but-unsent messages back in the queue without spending an attempt. */
async function release(sb: SupabaseClient, rest: MessageRow[], error?: string) {
  for (const r of rest) {
    await sb.from("messages").update({ status: "queued", attempts: Math.max(r.attempts - 1, 0), ...(error ? { error } : {}) }).eq("id", r.id);
  }
  return rest.length;
}

/** Messages stuck in "sending" (a run was killed before it finished) go back to the queue, or fail after MAX_ATTEMPTS. */
async function requeueStale(sb: SupabaseClient) {
  const cutoff = new Date(Date.now() - STALE_SENDING_MS).toISOString();
  await sb.from("messages").update({ status: "queued", error: "Sending was interrupted; retried automatically" })
    .eq("status", "sending").lt("updated_at", cutoff).lt("attempts", MAX_ATTEMPTS);
  await sb.from("messages").update({ status: "failed", error: "Sending was interrupted" })
    .eq("status", "sending").lt("updated_at", cutoff).gte("attempts", MAX_ATTEMPTS);
}

/** Apply a tracking/webhook status to a message, never regressing it. */
export async function applyStatus(
  sb: SupabaseClient,
  where: { id?: string; providerId?: string },
  incoming: MessageStatus,
  extra: { error?: string; payload?: unknown; at?: Date } = {},
) {
  let q = sb.from("messages").select("id,event_id,status");
  q = where.id ? q.eq("id", where.id) : q.eq("provider_message_id", where.providerId!);
  const { data: m } = await q.maybeSingle<{ id: string; event_id: string; status: MessageStatus }>();
  if (!m) return null;
  const status = nextStatus(m.status, incoming);
  const patch: Record<string, unknown> = { status };
  const col = STATUS_TIMESTAMP[incoming];
  if (col) patch[col] = (extra.at ?? new Date()).toISOString();
  if (incoming === "clicked" || incoming === "replied") patch.opened_at ??= patch[col!];
  if (extra.error) patch.error = extra.error;
  // only set timestamp columns that are still empty
  const { data: cur } = await sb.from("messages").select("sent_at,delivered_at,opened_at,clicked_at,replied_at").eq("id", m.id).single();
  for (const k of ["sent_at", "delivered_at", "opened_at", "clicked_at", "replied_at"]) if (cur?.[k as keyof typeof cur]) delete patch[k];
  await sb.from("messages").update(patch).eq("id", m.id);
  await sb.from("message_events").insert({ message_id: m.id, event_id: m.event_id, kind: incoming, payload: extra.payload ?? null });
  return m;
}

/** Enqueue due scheduled campaigns and automations. */
export async function runSchedules(sb: SupabaseClient) {
  const now = new Date();
  const results: string[] = [];

  const { data: due } = await sb.from("campaigns").select("*").eq("status", "scheduled").lte("scheduled_at", now.toISOString());
  for (const c of due ?? []) {
    try {
      await sb.from("campaigns").update({ status: "sending" }).eq("id", c.id);
      const r = await enqueue(sb, { eventId: c.event_id, templateId: c.template_id, audience: c.audience, campaignId: c.id });
      await sb.from("campaigns").update({ status: "done" }).eq("id", c.id);
      results.push(`campaign ${c.id}: ${r.queued}`);
    } catch (e) {
      await sb.from("campaigns").update({ status: "cancelled" }).eq("id", c.id);
      results.push(`campaign ${c.id}: error ${(e as Error).message}`);
    }
  }

  const { data: autos } = await sb.from("automations").select("*, event:events(event_date,status)").eq("enabled", true).is("last_run_at", null);
  for (const a of autos ?? []) {
    const ev = a.event as { event_date: string | null; status: string };
    if (!ev?.event_date || ev.status !== "active") continue;
    const runOn = new Date(ev.event_date + "T10:00:00Z");
    runOn.setUTCDate(runOn.getUTCDate() - a.days_before);
    if (runOn > now) continue;
    try {
      const r = await enqueue(sb, { eventId: a.event_id, templateId: a.template_id, audience: a.audience, automationId: a.id });
      results.push(`automation ${a.id}: ${r.queued}`);
    } catch (e) {
      results.push(`automation ${a.id}: error ${(e as Error).message}`);
    }
    await sb.from("automations").update({ last_run_at: now.toISOString() }).eq("id", a.id);
  }
  return results;
}
