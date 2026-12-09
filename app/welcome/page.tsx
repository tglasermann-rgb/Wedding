import type { Metadata } from "next";
import Link from "next/link";
import { Confetti } from "@/components/home/confetti";
import { Logo } from "@/components/brand/logo";
import { stripe } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { ResendLink } from "./resend";

export const metadata: Metadata = { title: "Welcome · Celebrate", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  const s = stripe();
  const session = s && session_id?.startsWith("cs_") ? await s.checkout.sessions.retrieve(session_id).catch(() => null) : null;
  const paid = session?.status === "complete";
  const { data: bill } = paid
    ? await createAdminClient().from("event_billing").select("event_id").eq("stripe_checkout_session_id", session.id).maybeSingle()
    : { data: null };
  const email = session?.customer_details?.email ?? session?.customer_email ?? "";

  return (
    <main className="grid min-h-screen place-items-center bg-linen px-6 py-16">
      {!bill && paid && <meta httpEquiv="refresh" content="4" />}
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Celebrate home" className="mx-auto mb-8 block w-fit"><Logo size={30} /></Link>
        <div className="relative overflow-hidden rounded-[2rem] bg-aubergine px-8 py-14 text-center text-linen shadow-2xl shadow-aubergine/25">
          {paid ? (
            <>
              {bill && <Confetti count={40} />}
              <p className="text-5xl">{bill ? "🎉" : "⏳"}</p>
              <h1 className="mt-5 font-display text-3xl font-bold">{bill ? "You’re all set!" : "Payment received"}</h1>
              {bill ? (
                <>
                  <p className="mx-auto mt-3 max-w-sm text-linen/75">
                    We sent a login link to <b className="text-linen">{email}</b>. Open it to go straight to your dashboard.
                  </p>
                  <div className="mt-8"><ResendLink sessionId={session.id} /></div>
                </>
              ) : (
                <p className="mx-auto mt-3 max-w-sm text-linen/75">We’re creating your celebration. This page updates by itself in a few seconds.</p>
              )}
            </>
          ) : (
            <>
              <h1 className="font-display text-3xl font-bold">We couldn’t find that payment</h1>
              <p className="mx-auto mt-3 max-w-sm text-linen/75">If you were charged, you’ll get an email from us shortly. You can also log in with your email.</p>
              <Link href="/login" className="mt-8 inline-block rounded-full bg-marigold px-7 py-3 font-semibold text-aubergine">Log in</Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
