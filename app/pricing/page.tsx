import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { INCLUDED, isPlanId, PLAN_IDS, PLANS } from "@/lib/billing/plans";
import { planPrices } from "@/lib/billing/stripe";
import { env } from "@/lib/env";
import { EVENT_TYPE_OPTIONS } from "@/lib/event-types";
import { CheckoutDialog, ChoosePlanButton } from "./checkout-dialog";

export const metadata: Metadata = {
  title: "Pricing · Celebrate",
  description: "One simple monthly plan per celebration: website, RSVPs, email and WhatsApp invitations, seating and live photos.",
};

// Prices come from Stripe; re-read them every few minutes, not on every visit.
export const revalidate = 300;

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [{ plan }, prices] = await Promise.all([searchParams, planPrices()]);
  const buyable = PLAN_IDS.filter((id) => prices[id]);
  const host = env.appUrl().replace(/^https?:\/\//, "");

  return (
    <main className="min-h-screen overflow-x-clip bg-linen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Celebrate home"><Logo size={30} /></Link>
        <Link href="/login" className="text-sm font-medium text-stone-600 hover:text-aubergine">Log in</Link>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-12 pt-6 text-center lg:pt-12">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-marigold-dark">Pricing</p>
        <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight text-aubergine sm:text-5xl">
          Everything for your celebration, <span className="text-marigold">one monthly plan.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-stone-600">Every plan includes every feature. Pick the one that fits your guest list. It ends on its own a week after your event.</p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-6 md:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const p = PLANS[id];
          const price = prices[id];
          return (
            <article key={id} className={`relative flex flex-col rounded-[2rem] p-7 ${p.highlight ? "bg-aubergine text-linen shadow-2xl shadow-aubergine/25" : "border border-stone-200/70 bg-white/80 text-stone-700"}`}>
              {p.highlight && <span className="absolute -top-3 left-7 rounded-full bg-marigold px-3 py-1 text-xs font-bold uppercase tracking-wider text-aubergine">Most popular</span>}
              <h2 className={`font-display text-2xl font-bold ${p.highlight ? "text-linen" : "text-aubergine"}`}>{p.name}</h2>
              <p className={p.highlight ? "text-linen/70" : "text-stone-500"}>{p.tagline}</p>
              <p className="mt-6 font-display text-4xl font-bold">{price ? price.label : "Ask us"}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-marigold">✓</span>{f}</li>)}
              </ul>
              {price ? (
                <ChoosePlanButton planId={id} className={`mt-7 rounded-full px-6 py-3 text-center font-semibold transition hover:-translate-y-0.5 ${p.highlight ? "bg-marigold text-aubergine" : "bg-aubergine text-linen"}`}>Choose {p.name}</ChoosePlanButton>
              ) : (
                <Link href={`/start?from=pricing-${id}`} className={`mt-7 rounded-full px-6 py-3 text-center font-semibold transition hover:-translate-y-0.5 ${p.highlight ? "bg-marigold text-aubergine" : "bg-aubergine text-linen"}`}>Talk to us</Link>
              )}
            </article>
          );
        })}
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-6">
        <div className="rounded-[2rem] border border-stone-200/70 bg-white/60 px-7 py-6">
          <p className="text-sm font-semibold text-aubergine">Included in every plan</p>
          <ul className="mt-3 grid gap-2 text-sm text-stone-600 sm:grid-cols-2">
            {INCLUDED.map((f) => <li key={f} className="flex gap-2"><span className="text-marigold">✓</span>{f}</li>)}
          </ul>
        </div>
      </section>

      <section className={`mx-auto grid gap-10 px-6 pb-24 pt-14 ${buyable.length ? "max-w-3xl" : "max-w-6xl lg:grid-cols-[1fr_1.15fr] lg:gap-16"}`}>
        <div className={buyable.length ? "" : "lg:sticky lg:top-10 lg:self-start"}>
          <h2 className="font-display text-3xl font-bold text-aubergine">Questions</h2>
          <dl className="mt-6 space-y-5 text-sm">
            {[
              ["When am I charged?", "Today, and then every month on the same day. Your plan ends on its own a week after your event, so there are no surprise charges later. A month that starts before then is charged in full."],
              ["What happens when it ends?", "Your website and photos stay up and nothing is deleted. RSVPs and sending invitations pause. You can also cancel earlier, or keep your plan going, from your dashboard."],
              ["Can I change plans?", "Yes, from your dashboard at any time. Stripe prorates the difference."],
              ["Need something bigger or custom?", "Write to us and we’ll set it up with you."],
            ].map(([q, a]) => (
              <div key={q}><dt className="font-semibold text-aubergine">{q}</dt><dd className="mt-1 text-stone-600">{a}</dd></div>
            ))}
          </dl>
          <Link href="/start?from=pricing" className="mt-6 inline-block text-sm font-semibold text-aubergine underline decoration-marigold decoration-2 underline-offset-4">Prefer to talk first? Contact us</Link>
        </div>
        {!buyable.length && (
          <div className="rounded-[2rem] bg-aubergine px-8 py-14 text-center text-linen">
            <h2 className="font-display text-2xl font-bold">Online checkout is coming soon</h2>
            <p className="mx-auto mt-3 max-w-sm text-linen/75">Tell us about your celebration and we’ll set everything up with you within one business day.</p>
            <Link href="/start?from=pricing" className="mt-7 inline-block rounded-full bg-marigold px-7 py-3 font-semibold text-aubergine">Get started</Link>
          </div>
        )}
      </section>
      {buyable.length > 0 && (
        <CheckoutDialog host={host} types={EVENT_TYPE_OPTIONS} initialPlan={isPlanId(plan) && buyable.includes(plan) ? plan : undefined}
          plans={buyable.map((id) => ({ id, name: PLANS[id].name, price: prices[id]!.label }))} />
      )}
    </main>
  );
}
