"use server";

import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { parseCheckoutDetails } from "@/lib/billing/plans";
import { stripe } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export type CheckoutState = { error?: string; field?: string } | null;

/** Validates the form, then sends the buyer to Stripe Checkout. The event is created by the webhook once Stripe confirms payment. */
export async function startCheckout(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const parsed = parseCheckoutDetails(Object.fromEntries(fd));
  if (!parsed.ok) return { error: parsed.error };
  const d = parsed.details;
  const s = stripe();
  const priceId = env.stripe()?.prices[d.plan];
  if (!s || !priceId) return { error: "Online payment isn’t available right now. Please use the contact form and we’ll set you up." };

  const { data: taken } = await createAdminClient().from("events").select("id").eq("slug", d.slug).maybeSingle();
  if (taken) return { error: `celebrate.host/${d.slug} is already taken. Try another web address.`, field: "slug" };

  const app = env.appUrl();
  const metadata = { plan: d.plan, type: d.type, hosts: d.hosts, title: d.title, slug: d.slug, event_date: d.event_date, email: d.email };
  let url: string | null = null;
  try {
    const session = await s.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: d.email,
      allow_promotion_codes: true,
      billing_address_collection: "auto",
      metadata,
      subscription_data: { metadata },
      success_url: `${app}/welcome?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${app}/pricing?plan=${d.plan}#checkout`,
    });
    url = session.url;
  } catch (e) {
    console.error("checkout session failed", (e as Error).message);
  }
  if (!url) return { error: "We couldn’t open the payment page. Please try again in a moment." };
  redirect(url);
}
