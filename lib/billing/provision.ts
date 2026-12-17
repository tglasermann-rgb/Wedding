import "server-only";
import type Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { platformAdminEmails } from "@/lib/admin/notify";
import { env } from "@/lib/env";
import { createEventWithDefaults, findOrCreateUser } from "@/lib/events/create";
import { emailProvider } from "@/lib/messaging/dispatcher";
import { createAdminClient } from "@/lib/supabase/admin";
import { eventStatusFor, formatMonthly, parseCheckoutDetails, planEndsAt, planForPrice, PLANS, slugCandidates, type PlanId } from "./plans";
import { stripe } from "./stripe";

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

function periodEnd(sub: Stripe.Subscription): string | null {
  const end = sub.items.data[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : null;
}

const cancelAt = (sub: Stripe.Subscription) => (sub.cancel_at ? new Date(sub.cancel_at * 1000).toISOString() : null);

/**
 * Makes the event's subscription end a week after its date (see planEndsAt), or keep renewing
 * when there is no date. Called after purchase and whenever the host changes the date.
 */
export async function scheduleSubscriptionEnd(eventId: string, eventDate: string | null): Promise<void> {
  const s = stripe();
  if (!s) return;
  const admin = createAdminClient();
  const { data: bill } = await admin.from("event_billing").select("stripe_subscription_id, status").eq("event_id", eventId).maybeSingle();
  if (!bill?.stripe_subscription_id || ["canceled", "incomplete_expired"].includes(bill.status)) return;
  const end = planEndsAt(eventDate);
  await s.subscriptions.update(bill.stripe_subscription_id, {
    // "" clears a scheduled end; a cancellation the host made in the portal stays.
    cancel_at: end ?? "",
    proration_behavior: "none",
  });
  await syncSubscription(bill.stripe_subscription_id);
}

/** Handles one verified Stripe webhook event. Safe to run twice for the same event. */
export async function handleStripeEvent(evt: Stripe.Event): Promise<string> {
  switch (evt.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return provisionCheckout(evt.data.object);
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return syncSubscription(evt.data.object.id);
    default:
      return `ignored ${evt.type}`;
  }
}

/** A paid checkout becomes an active event with its owner, and the owner gets a link to log in. */
export async function provisionCheckout(session: Stripe.Checkout.Session): Promise<string> {
  if (session.mode !== "subscription" || session.status !== "complete") return "not a completed subscription checkout";
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return "payment pending";
  const s = stripe();
  if (!s) throw new Error("Stripe is not configured");
  const admin = createAdminClient();

  const { data: done } = await admin.from("event_billing").select("event_id").eq("stripe_checkout_session_id", session.id).maybeSingle();
  if (done) return `already provisioned ${done.event_id}`;

  const parsed = parseCheckoutDetails(session.metadata ?? {});
  if (!parsed.ok) throw new Error(`Checkout ${session.id} has bad metadata: ${parsed.error}`);
  const d = parsed.details;
  const subscriptionId = idOf(session.subscription);
  const customerId = idOf(session.customer);
  if (!subscriptionId || !customerId) throw new Error(`Checkout ${session.id} has no subscription or customer`);
  const sub = await s.subscriptions.retrieve(subscriptionId);
  const plan: PlanId = planForPrice(sub.items.data[0]?.price.id, env.stripe()?.prices ?? {}) ?? d.plan;

  let eventId: string | null = null;
  let slug = d.slug;
  for (const candidate of slugCandidates(d.slug)) {
    const r = await createEventWithDefaults(admin, {
      title: d.title, hosts: d.hosts, slug: candidate, type: d.type, event_date: d.event_date || null,
      status: eventStatusFor(sub.status), limits: PLANS[plan].limits,
    });
    if ("id" in r) { eventId = r.id; slug = candidate; break; }
    if (r.error !== "taken") throw new Error(r.error);
  }
  if (!eventId) throw new Error(`No free web address for ${d.slug}`);

  const { error: billErr } = await admin.from("event_billing").insert({
    event_id: eventId, plan, stripe_customer_id: customerId, stripe_subscription_id: subscriptionId,
    stripe_checkout_session_id: session.id, status: sub.status, cancel_at_period_end: sub.cancel_at_period_end, current_period_end: periodEnd(sub), cancel_at: cancelAt(sub),
  });
  if (billErr) {
    // A parallel delivery of the same webhook got there first: keep its event, drop ours.
    await admin.from("events").delete().eq("id", eventId);
    if (billErr.code === "23505") return "provisioned by a parallel delivery";
    throw new Error(billErr.message);
  }

  const email = (session.customer_details?.email ?? d.email).toLowerCase();
  const owner = await findOrCreateUser(admin, email);
  if (owner) await admin.from("event_members").upsert({ event_id: eventId, user_id: owner.id, role: "owner" });
  else await admin.from("event_invites").insert({ event_id: eventId, email, role: "owner" });
  await s.subscriptions.update(subscriptionId, { metadata: { ...sub.metadata, event_id: eventId, slug } }).catch(() => undefined);
  await scheduleSubscriptionEnd(eventId, d.event_date || null).catch((e) => console.error("could not schedule the plan's end", e));
  const welcome = await sendLoginEmail(admin, email, eventId, d.hosts, slug, true).then(() => null, (e: Error) => {
    console.error("welcome email failed", e);
    return e.message;
  });
  await notifySale(admin, {
    eventId, slug, hosts: d.hosts, email, plan, eventDate: d.event_date || null,
    amount: session.amount_total, currency: session.currency, welcomeError: welcome,
  }).catch((e) => console.error("sale notice failed", e));
  return `provisioned ${eventId} (${slug})`;
}

/** Mirrors a subscription's current state (read fresh from Stripe, so event order doesn't matter). */
export async function syncSubscription(subscriptionId: string): Promise<string> {
  const s = stripe();
  if (!s) throw new Error("Stripe is not configured");
  const admin = createAdminClient();
  const { data: bill } = await admin.from("event_billing").select("event_id, plan").eq("stripe_subscription_id", subscriptionId).maybeSingle();
  if (!bill) return "no event for this subscription yet";
  const sub = await s.subscriptions.retrieve(subscriptionId);
  const plan = planForPrice(sub.items.data[0]?.price.id, env.stripe()?.prices ?? {}) ?? (bill.plan as PlanId);

  await admin.from("event_billing").update({
    plan, status: sub.status, cancel_at_period_end: sub.cancel_at_period_end, current_period_end: periodEnd(sub), cancel_at: cancelAt(sub), updated_at: new Date().toISOString(),
  }).eq("event_id", bill.event_id);

  const { data: ev } = await admin.from("events").select("status").eq("id", bill.event_id).single();
  const patch: Record<string, unknown> = {};
  if (ev && ev.status !== "archived") patch.status = eventStatusFor(sub.status);
  if (plan !== bill.plan && PLANS[plan]) patch.limits = PLANS[plan].limits;
  if (Object.keys(patch).length) await admin.from("events").update(patch).eq("id", bill.event_id);
  return `synced ${bill.event_id}: ${sub.status}, ${plan}`;
}

export interface Sale {
  eventId: string; slug: string; hosts: string; email: string; plan: PlanId; eventDate: string | null;
  amount: number | null; currency: string | null; welcomeError: string | null;
}

/** The email platform admins get for each sale. */
export function saleNotice(sale: Sale, app: string): { subject: string; html: string; text: string } {
  const paid = sale.amount != null && sale.currency ? (formatMonthly(sale.amount, sale.currency) ?? "").replace(/\/mo.*$/, "") : "";
  const rows: [string, string][] = [
    ["Hosts", sale.hosts], ["Email", sale.email], ["Plan", PLANS[sale.plan]?.name ?? sale.plan],
    ["Paid now", paid || "—"], ["Event date", sale.eventDate ?? "Not set"], ["Website", `${app.replace(/^https?:\/\//, "")}/${sale.slug}`],
  ];
  const warn = sale.welcomeError ? `The welcome email to the buyer failed (${sale.welcomeError}). They can log in at ${app}/login, or send them a link from /admin.` : null;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#2b1d33"><h2 style="margin:0 0 12px">New sale: ${esc(sale.hosts)}</h2>${
    warn ? `<p style="background:#fff1f2;color:#9f1239;padding:10px 12px;border-radius:8px">${esc(warn)}</p>` : ""
  }<table cellpadding="6">${rows.map(([k, v]) => `<tr><td style="color:#78716c">${k}</td><td>${esc(v)}</td></tr>`).join("")}</table><p><a href="${app}/admin">Open in Celebrate</a></p></div>`;
  const text = [`New sale: ${sale.hosts}`, warn, ...rows.map(([k, v]) => `${k}: ${v}`), `${app}/admin`].filter(Boolean).join("\n");
  return { subject: `New Celebrate sale: ${sale.hosts} (${PLANS[sale.plan]?.name ?? sale.plan})`, html, text };
}

async function notifySale(admin: SupabaseClient, sale: Sale) {
  if (!env.sender()) return;
  const to = await platformAdminEmails(admin);
  if (!to.length) return;
  const msg = saleNotice(sale, env.appUrl());
  const provider = emailProvider();
  await Promise.all(to.map((t) => provider.send({ to: t, ...msg, replyTo: sale.email })));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Emails a one-time login link straight into the event's dashboard. */
export async function sendLoginEmail(admin: SupabaseClient, email: string, eventId: string, hosts: string, slug: string, welcome: boolean) {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) throw new Error(error?.message ?? "Could not create a login link");
  const app = env.appUrl();
  const link = `${app}/auth/callback?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=magiclink&next=${encodeURIComponent(`/dashboard/${eventId}`)}`;
  const heading = welcome ? `Welcome to Celebrate, ${hosts}!` : "Your login link";
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#faf5ef;font-family:Helvetica,Arial,sans-serif;color:#2e1f3a;line-height:1.55">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;padding:32px"><tr><td>
<h1 style="margin:0 0 16px;font-size:24px">${esc(heading)}</h1>
<p style="margin:0 0 16px">${welcome ? "Your payment went through and your celebration is ready. " : ""}Use the button below to open your dashboard. It works once and expires in an hour; you can always get a new one at <a href="${app}/login" style="color:#2e1f3a">${esc(app.replace(/^https?:\/\//, ""))}/login</a>.</p>
<p style="text-align:center;margin:28px 0"><a href="${esc(link)}" style="background:#2e1f3a;color:#faf5ef;padding:13px 30px;border-radius:999px;text-decoration:none;font-weight:600">Open my dashboard</a></p>
<p style="margin:0;color:#7b6c7e;font-size:14px">Your website will live at <b>${esc(app.replace(/^https?:\/\//, ""))}/${esc(slug)}</b>.</p>
</td></tr></table></td></tr></table></body></html>`;
  const r = await emailProvider().send({
    to: email, subject: welcome ? "Your celebration is ready 🎉" : "Your Celebrate login link", html,
    text: `${heading}\n\nOpen your dashboard: ${link}\n\nThe link works once and expires in an hour. You can get a new one at ${app}/login.`,
  });
  if (!r.ok) throw new Error(r.error ?? "Email failed");
}
