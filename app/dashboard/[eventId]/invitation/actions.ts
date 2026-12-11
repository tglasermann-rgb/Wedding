"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { env } from "@/lib/env";
import { emailColors, invHash, invitationSchema, type InvitationSettings } from "@/lib/invitation";
import { envelopeImageUrl, inviteUrl, loadInvitation } from "@/lib/invitation-data";
import { buildEnvelopeEmailHtml } from "@/lib/messaging/email-html";
import { createAdminClient } from "@/lib/supabase/admin";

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

/** Emails the invitation (as the first guest would get it) to any address the host types (default: their own). */
export async function sendTestInvitation(eventId: string, to?: string): Promise<{ ok: boolean; message: string }> {
  const { user, event } = await requireEvent(eventId, { edit: true, area: "invitation" });
  const dest = (to || user.email || "").trim();
  if (!dest) return { ok: false, message: "Type the email address to send the test to." };
  if (!z.email().safeParse(dest).success) return { ok: false, message: `“${dest}” doesn't look like an email address.` };
  if (!env.sender()) return { ok: false, message: "Email isn't connected yet, so the test can't be sent. Use “Preview as a guest” for now." };
  // Sample household for the test, read with the service role: invitation-only members can't read guests.
  const admin = createAdminClient();
  const { data: hh } = await admin.from("households").select("token").eq("event_id", eventId).order("created_at").limit(1).maybeSingle();
  const d = await loadInvitation(admin, { eventId }, hh?.token);
  if (!d) return { ok: false, message: "Event not found." };
  const url = inviteUrl(event.slug, hh?.token);
  const html = buildEnvelopeEmailHtml({
    hosts: d.data.hosts, envelopeUrl: envelopeImageUrl(event.slug, hh?.token, invHash(d.inv), true), inviteUrl: url,
    dateText: d.data.dateText, venue: d.data.venue, message: "This is a test of your invitation email.",
    ...emailColors(d.inv), trackClick: (u) => u, pixelUrl: `${env.appUrl()}/icons/icon-192.png`,
  });
  const { emailProvider } = await import("@/lib/messaging/dispatcher");
  const r = await emailProvider().send({ to: dest, subject: `[Test] ${d.data.hosts} — You're invited`, html, text: `Open your invitation: ${url}` });
  return r.ok ? { ok: true, message: `Sent to ${dest}. Check your inbox (and spam).` } : { ok: false, message: `Couldn't send: ${r.error}` };
}
