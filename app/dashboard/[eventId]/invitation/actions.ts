"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { env } from "@/lib/env";
import { emailColors, invHash, invitationSchema, type InvitationSettings } from "@/lib/invitation";
import { envelopeImageUrl, inviteUrl, loadInvitation } from "@/lib/invitation-data";
import { buildEnvelopeEmailHtml } from "@/lib/messaging/email-html";

export async function saveInvitation(eventId: string, input: InvitationSettings) {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "invitation" });
  const parsed = invitationSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, message: `Please check “${issue?.path.join(".") || "the form"}”: ${issue?.message ?? "invalid value"}` };
  }
  const invitation = parsed.data;
  const { error } = await supabase.from("event_sites").upsert({ event_id: eventId, invitation, updated_at: new Date().toISOString() });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/${event.slug}/invite`);
  return { ok: true, message: "Saved" };
}

/**
 * Emails the invitation to any address the host types (default: their own), exactly as the chosen
 * invitation (household) would get it. Without a choice, the first invitation of the event is used.
 */
export async function sendTestInvitation(eventId: string, to?: string, token?: string): Promise<{ ok: boolean; message: string }> {
  const { supabase, user, event } = await requireEvent(eventId, { edit: true, area: "invitation" });
  const dest = (to || user.email || "").trim();
  if (!dest) return { ok: false, message: "Type the email address to send the test to." };
  if (!z.email().safeParse(dest).success) return { ok: false, message: `“${dest}” doesn't look like an email address.` };
  if (!env.sender()) return { ok: false, message: "Email isn't connected yet, so the test can't be sent. Use “Preview as a guest” for now." };
  let hq = supabase.from("households").select("token,name").eq("event_id", eventId);
  hq = token ? hq.eq("token", token) : hq.order("created_at").limit(1);
  const { data: hh } = await hq.maybeSingle();
  if (token && !hh) return { ok: false, message: "That invitation isn't in this event any more. Reload the page and pick another." };
  const d = await loadInvitation(supabase, { eventId }, hh?.token);
  if (!d) return { ok: false, message: "Event not found." };
  const url = inviteUrl(event.slug, hh?.token);
  const html = buildEnvelopeEmailHtml({
    hosts: d.data.hosts, envelopeUrl: envelopeImageUrl(event.slug, hh?.token, invHash(d.inv), true), inviteUrl: url,
    dateText: d.data.dateText, venue: d.data.venue, message: "This is a test of your invitation email.",
    ...emailColors(d.inv), trackClick: (u) => u, pixelUrl: `${env.appUrl()}/icons/icon-192.png`,
  });
  const { emailProvider } = await import("@/lib/messaging/dispatcher");
  const r = await emailProvider().send({ to: dest, subject: `[Test] ${d.data.hosts} — You're invited`, html, text: `Open your invitation: ${url}` });
  const as = hh?.name ? ` as “${hh.name}” would get it` : "";
  return r.ok ? { ok: true, message: `Sent to ${dest}${as}. Check your inbox (and spam).` } : { ok: false, message: `Couldn't send: ${r.error}` };
}
