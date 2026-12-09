import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { EVENT_TYPE_OPTIONS } from "@/lib/event-types";
import { LeadForm } from "./lead-form";

export const metadata: Metadata = {
  title: "Create your page · Celebrate",
  description: "Tell us about your celebration and we’ll set up your page, guest list and invitations.",
};

const STEPS = [
  ["Tell us about it", "A minute here: what you’re celebrating, when, and roughly how many people."],
  ["We set it up", "We create your page and dashboard, load your guest list and get your invitations ready."],
  ["You’re live", "Log in, make it yours and send the first invitations whenever you like."],
] as const;

export default async function StartPage({ searchParams }: { searchParams: Promise<{ from?: string; type?: string }> }) {
  const { from, type } = await searchParams;
  return (
    <main className="min-h-screen overflow-x-clip bg-linen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Celebrate home"><Logo size={30} /></Link>
        <nav className="flex items-center gap-6 text-sm">
          <Link href="/pricing" className="font-medium text-stone-600 hover:text-aubergine">Pricing</Link>
          <Link href="/login" className="font-medium text-stone-600 hover:text-aubergine">Log in</Link>
        </nav>
      </header>

      <div className="mx-auto grid max-w-6xl gap-10 px-6 pb-24 pt-4 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:pt-10">
        <section className="lg:sticky lg:top-10 lg:self-start">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-marigold-dark">Create your page</p>
          <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-tight text-aubergine sm:text-5xl">
            Let’s get your celebration <span className="text-marigold">ready.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg text-stone-600">
            Tell us a little about your event. We’ll reply within one business day to set everything up with you.
          </p>
          <ol className="mt-10 space-y-6">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-aubergine font-display font-bold text-marigold">{i + 1}</span>
                <div>
                  <p className="font-semibold text-aubergine">{title}</p>
                  <p className="mt-0.5 text-sm text-stone-600">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <LeadForm types={EVENT_TYPE_OPTIONS} source={from?.slice(0, 40) ?? null} initialType={type ?? null} />
      </div>
    </main>
  );
}
