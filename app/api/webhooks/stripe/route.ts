import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { handleStripeEvent } from "@/lib/billing/provision";
import { stripe } from "@/lib/billing/stripe";

/**
 * Stripe webhook. In the Stripe dashboard, send these events to /api/webhooks/stripe:
 * checkout.session.completed, checkout.session.async_payment_succeeded,
 * customer.subscription.updated, customer.subscription.deleted.
 * A 500 makes Stripe retry; every handler is safe to run twice.
 */
export async function POST(req: NextRequest) {
  const s = stripe();
  const secret = env.stripe()?.webhookSecret;
  if (!s || !secret) return new NextResponse("billing not configured", { status: 503 });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new NextResponse("missing signature", { status: 400 });

  let event;
  try {
    event = s.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new NextResponse("bad signature", { status: 400 });
  }
  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error(`stripe webhook ${event.type} ${event.id} failed`, e);
    return new NextResponse("handler failed", { status: 500 });
  }
}
