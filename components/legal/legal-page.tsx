import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { LEGAL } from "@/lib/legal";

/** Shared shell for the Privacy Policy and Terms: readable column, table of contents, footer. */
export function LegalPage({ title, intro, sections }: { title: string; intro: ReactNode; sections: { id: string; title: string; body: ReactNode }[] }) {
  return (
    <main className="min-h-screen bg-linen">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link href="/" aria-label="Celebrate home"><Logo size={28} /></Link>
        <nav className="flex gap-5 text-sm font-medium text-stone-600">
          <Link href="/privacy" className="hover:text-aubergine">Privacy</Link>
          <Link href="/terms" className="hover:text-aubergine">Terms</Link>
        </nav>
      </header>

      <div className="mx-auto max-w-5xl px-6 pb-24 pt-6 lg:grid lg:grid-cols-[220px_1fr] lg:gap-14">
        <aside className="hidden lg:block">
          <nav className="sticky top-8 space-y-1 text-sm">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-stone-400">On this page</p>
            {sections.map((s, i) => (
              <a key={s.id} href={`#${s.id}`} className="block rounded-lg px-2 py-1 text-stone-600 hover:bg-white hover:text-aubergine">{i + 1}. {s.title}</a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-marigold-dark">Last updated {LEGAL.effectiveDate}</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-aubergine sm:text-5xl">{title}</h1>
          <div className="legal mt-6 text-lg text-stone-700">{intro}</div>
          {sections.map((s, i) => (
            <section key={s.id} id={s.id} className="legal mt-12 scroll-mt-8">
              <h2 className="font-display text-2xl font-bold text-aubergine">{i + 1}. {s.title}</h2>
              {s.body}
            </section>
          ))}
          <p className="mt-16 rounded-2xl bg-white px-5 py-4 text-sm text-stone-600 ring-1 ring-stone-200">
            Questions about this page? Write to <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
          </p>
        </article>
      </div>
    </main>
  );
}
