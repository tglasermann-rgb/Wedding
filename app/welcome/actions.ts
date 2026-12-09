"use server";

import { sendLoginEmail } from "@/lib/billing/provision";
import { stripe } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResendState = { ok?: boolean; error?: string } | null;

/** Sends the buyer a fresh login link. Only to the email on the paid checkout, and only for a day after buying. */
export async function resendLogin(_prev: ResendState, fd: FormData): Promise<ResendState> {
  const sessionId = String(fd.get("session_id") ?? "");
  const s = stripe();
  if (!s || !sessionId.startsWith("cs_")) return { error: "This link has expired. Log in with your email instead." };
  const session = await s.checkout.sessions.retrieve(sessionId).catch(() => null);
  if (!session || session.status !== "complete" || Date.now() / 1000 - session.created > 86_400) return { error: "This link has expired. Log in with your email instead." };
  const admin = createAdminClient();
  const { data: bill } = await admin.from("event_billing").select("event_id, events(hosts, slug)").eq("stripe_checkout_session_id", sessionId).maybeSingle();
  const ev = bill?.events as unknown as { hosts: string; slug: string } | null;
  const email = session.customer_details?.email ?? session.customer_email;
  if (!bill || !ev || !email) return { error: "We’re still setting things up. Try again in a minute." };
  try {
    await sendLoginEmail(admin, email, bill.event_id, ev.hosts, ev.slug, false);
    return { ok: true };
  } catch {
    return { error: "We couldn’t send the email. Try logging in with your email instead." };
  }
}
