"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { loadGuests, loadSessions, rsvpLink } from "@/lib/data";
import { invitationDates } from "@/lib/invitation-dates";
import { sessionsForGuests } from "@/lib/sessions";
import { env } from "@/lib/env";
import { renderTemplate } from "@/lib/messaging/render-template";
import { presetLayout } from "@/lib/messaging/presets";
import { buildTestEmail } from "@/lib/messaging/test-email";
import { waNumber } from "@/lib/messaging/wa-link";
import { smsLinks, smsSafe } from "@/lib/messaging/sms-text";
import { audienceSchema, resolveAudience } from "@/lib/messaging/audience";
import type { ActionState } from "@/components/action-form";
import { createCampaign } from "./actions";

const composeSchema = z.object({
  channel: z.enum(["email", "whatsapp", "sms"]),
  preset: z.string().min(1).max(60),
  subject: z.string().max(200).optional(),
  body: z.string().min(1, "Write a message first.").max(4000),
  wa_template_name: z.string().max(120).optional(),
});

function audienceFrom(fd: FormData) {
  return audienceSchema.parse({
    rsvp: fd.getAll("rsvp").map(String).filter(Boolean),
    sessionId: String(fd.get("sessionId") || "") || undefined,
    tags: [],
    side: String(fd.get("side") || "") || undefined,
    includeChildren: fd.get("includeChildren") ? true : false,
    noEmail: fd.get("noEmail") ? true : undefined,
    householdIds: fd.getAll("householdId").map(String).filter(Boolean),
  });
}

/** Live recipient count for the composer's audience picker. */
export async function countRecipients(eventId: string, fd: FormData) {
  const { supabase } = await requireEvent(eventId, { area: "messages" });
  const ch = fd.get("channel");
  const channel = ch === "whatsapp" || ch === "sms" ? ch : "email";
  const r = resolveAudience(await loadGuests(supabase, eventId), audienceFrom(fd), channel);
  return { recipients: r.recipients.length, skipped: r.skippedNoContact.length };
}

/** Saves the composed text as a template, then sends or schedules it like any campaign. */
export async function sendComposed(eventId: string, state: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true, area: "messages" });
    if (!fd.get("consent")) return { ok: false, message: "Please confirm your guests expect to hear from you." };
    const p = composeSchema.parse(Object.fromEntries(["channel", "preset", "subject", "body", "wa_template_name"].map((k) => [k, fd.get(k) ?? undefined])));
    const stamp = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const { data: tpl, error } = await supabase.from("message_templates").insert({
      event_id: eventId,
      channel: p.channel,
      name: `${p.preset} · ${stamp}`,
      subject: p.channel === "email" ? p.subject || p.preset : null,
      body: p.body,
      wa_template_name: p.channel === "whatsapp" ? p.wa_template_name || "event_invitation" : null,
      wa_language: "en_US",
      // Invitations and save-the-dates arrive as the sealed envelope with the guest's name.
      layout: p.channel === "email" ? presetLayout(String(fd.get("preset_id"))) : "letter",
    }).select("id").single();
    if (error) throw error;
    fd.set("templateId", tpl.id);
    fd.set("name", p.preset);
    const r = await createCampaign(eventId, state, fd);
    revalidatePath(`/dashboard/${eventId}`);
    return r;
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues[0].message : (e as Error).message;
    return { ok: false, message: msg };
  }
}

/**
 * Emails the message being written (subject and words as they are now, not saved) to the address the
 * host types, exactly as the chosen invitation would get it, marked “[Test]”. No guest gets anything
 * and it uses no message credits.
 */
export async function sendComposedTest(eventId: string, p: { to: string; token?: string; presetId: string; subject: string; body: string }): Promise<{ ok: boolean; message: string }> {
  try {
    const { supabase, event } = await requireEvent(eventId, { edit: true, area: "messages" });
    const dest = p.to.trim();
    if (!z.email().safeParse(dest).success) return { ok: false, message: `“${dest}” doesn't look like an email address.` };
    if (!p.body.trim()) return { ok: false, message: "Write a message first." };
    if (!env.sender()) return { ok: false, message: "Email isn't connected yet, so the test can't be sent." };
    const t = await buildTestEmail(supabase, event, { subject: p.subject.slice(0, 200), body: p.body.slice(0, 4000), layout: presetLayout(p.presetId), token: p.token || undefined });
    if (!t.ok) return t;
    const { emailProvider } = await import("@/lib/messaging/dispatcher");
    const r = await emailProvider().send({ to: dest, subject: t.subject, html: t.html, text: t.text, campaignId: event.sender_campaign_id ?? undefined });
    const as = t.household ? ` as “${t.household}” would get it` : "";
    return r.ok ? { ok: true, message: `Test sent to ${dest}${as}. Check your inbox (and spam).` } : { ok: false, message: `Couldn't send: ${r.error}` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export interface ManualRow {
  guestId: string;
  householdId: string;
  name: string;
  phone: string;
  digits: string | null;
  international: boolean;
  text: string;
  sentAt: string | null;
}

/**
 * Builds the personalised message for each guest so the host can send it from their own phone:
 * WhatsApp, or (channel "sms") the Messages app with the short links, from their own number.
 */
export async function prepareManual(eventId: string, fd: FormData): Promise<{ ok: boolean; message?: string; rows?: ManualRow[] }> {
  try {
    const { supabase, event } = await requireEvent(eventId, { edit: true, area: "messages" });
    const channel = fd.get("channel") === "sms" ? "sms" : "whatsapp";
    const body = String(fd.get("body") ?? "").trim();
    if (!body) return { ok: false, message: "Write a message first." };
    const [guests, sessions] = await Promise.all([loadGuests(supabase, eventId), loadSessions(supabase, eventId)]);
    const { recipients } = resolveAudience(guests, audienceFrom(fd), channel);
    // {{event_date}} is each invitation's own: its one day, or its first to last event.
    const dateFor = (householdId: string) =>
      invitationDates(event, sessionsForGuests(sessions, guests.filter((x) => x.household_id === householdId))).short;
    const { data: prior } = await supabase
      .from("messages").select("guest_id,sent_at,body").eq("event_id", eventId).eq("channel", channel).eq("provider_message_id", "manual");
    const app = env.appUrl();
    const seen = new Set<string>();
    const rows: ManualRow[] = [];
    for (const { guest: g, to } of recipients) {
      const n = waNumber(to);
      const key = n?.digits ?? to;
      if (seen.has(key)) continue; // one message per phone number
      seen.add(key);
      const token = g.household?.token ?? null;
      const filled = renderTemplate(body, {
        first_name: g.first_name, last_name: g.last_name, household: g.household?.name,
        event_title: event.title, hosts: event.hosts ?? event.title, event_date: dateFor(g.household_id),
        rsvp_link: g.household?.token ? rsvpLink(app, event.slug, g.household.token) : `${app}/${event.slug}`,
        site_link: `${app}/${event.slug}`,
        invite_link: `${app}/${event.slug}/invite${g.household?.token ? `?i=${g.household.token}` : ""}`,
        // Texts use the short links (/i/…, /r/…), like the automatic ones; no opt-out line, it's the host's own number.
        ...(channel === "sms" ? smsLinks(app, token) : {}),
      });
      const text = channel === "sms" ? smsSafe(filled).trim() : filled;
      const last = (prior ?? []).filter((p) => p.guest_id === g.id && p.body === text).map((p) => p.sent_at as string).sort().pop() ?? null;
      rows.push({ guestId: g.id, householdId: g.household_id, name: g.household?.name || [g.first_name, g.last_name].filter(Boolean).join(" "), phone: to, digits: n?.digits ?? null, international: n?.international ?? false, text, sentAt: last });
    }
    // Same order for everyone sharing the list.
    rows.sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, rows };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

/**
 * Records that the host opened WhatsApp or Messages for this guest, so it shows up in the message log and
 * others sharing the list see it. It can't tell whether they then tapped send. Costs no credits.
 */
export async function markManualSent(eventId: string, guestId: string, to: string, text: string, channel: "whatsapp" | "sms" = "whatsapp") {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "messages" });
  const now = new Date().toISOString();
  await supabase.from("messages").insert({
    event_id: eventId, guest_id: guestId, channel: channel === "sms" ? "sms" : "whatsapp", to_address: to, body: text.slice(0, 4000),
    status: "sent", sent_at: now, provider_message_id: "manual",
  });
  return now;
}
