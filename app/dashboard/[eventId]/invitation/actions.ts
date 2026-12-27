"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { env } from "@/lib/env";
import { invitationSchema, type InvitationSettings } from "@/lib/invitation";
import { PRESETS } from "@/lib/messaging/presets";
import { buildTestEmail } from "@/lib/messaging/test-email";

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
 * invitation (household) would get it: the words of the last invitation sent from Messages (or the
 * starting Invitation words) with every {{variable}} filled in. Without a choice, the first invitation is used.
 */
export async function sendTestInvitation(eventId: string, to?: string, token?: string): Promise<{ ok: boolean; message: string }> {
  const { supabase, user, event } = await requireEvent(eventId, { edit: true, area: "invitation" });
  const dest = (to || user.email || "").trim();
  if (!dest) return { ok: false, message: "Type the email address to send the test to." };
  if (!z.email().safeParse(dest).success) return { ok: false, message: `“${dest}” doesn't look like an email address.` };
  if (!env.sender()) return { ok: false, message: "Email isn't connected yet, so the test can't be sent. Use “Preview as a guest” for now." };
  const { data: last } = await supabase.from("message_templates").select("subject,body")
    .eq("event_id", eventId).eq("channel", "email").eq("layout", "envelope").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const preset = PRESETS.find((x) => x.id === "invite")!;
  const t = await buildTestEmail(supabase, event, { subject: last?.subject || preset.subject, body: last?.body || preset.body, layout: "envelope", token });
  if (!t.ok) return t;
  const { emailProvider } = await import("@/lib/messaging/dispatcher");
  const r = await emailProvider().send({ to: dest, subject: t.subject, html: t.html, text: t.text, campaignId: event.sender_campaign_id ?? undefined });
  const as = t.household ? ` as “${t.household}” would get it` : "";
  return r.ok ? { ok: true, message: `Sent to ${dest}${as}. Check your inbox (and spam).` } : { ok: false, message: `Couldn't send: ${r.error}` };
}
