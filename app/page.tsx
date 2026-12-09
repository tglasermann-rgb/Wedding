import Link from "next/link";
import { Logo, Mark } from "@/components/brand/logo";
import { HeroPhone, RotatingOccasion } from "@/components/home/hero";
import { FeatureExplorer } from "@/components/home/feature-explorer";
import { Reveal } from "@/components/home/reveal";

const CONTACT = "hello@celebrate.host";

const MARQUEE = ["Weddings", "Bar Mitzvahs", "Bat Mitzvahs", "Quinceañeras", "Brit Milahs", "Anniversaries", "Birthdays", "Baby showers", "Engagement parties", "Graduations"];

const STEPS = [
  { n: "1", t: "Build your page", d: "Pick a template and fill in the story, schedule, venue and FAQ. Ready in an afternoon.", icon: "🎨" },
  { n: "2", t: "Send the invites", d: "One personal link per household by WhatsApp or email. Reminders go out for you.", icon: "💌" },
  { n: "3", t: "Watch the yeses", d: "Replies land in your guest list live. Seat everyone and run the day from your phone.", icon: "🎉" },
];

const MORE = [
  { t: "Import from a spreadsheet", d: "Bring your list from Excel, Google Sheets or CSV in seconds.", icon: "📥", span: "" },
  { t: "Smart auto-seating", d: "Keeps families together, friends near friends and grandma away from the speakers.", icon: "✨", span: "col-span-2" },
  { t: "Photo gallery", d: "Engagement shots, family photos, or the story of how it all began.", icon: "📸", span: "" },
  { t: "Registry & gifts", d: "Link your registries or a honeymoon fund in one tidy section.", icon: "🎁", span: "" },
  { t: "Plus-ones & kids", d: "Decide who gets a guest, count children and kids' meals automatically.", icon: "👨‍👩‍👧", span: "" },
  { t: "Plan with your people", d: "Invite your partner, parents or planner to edit, or just to look.", icon: "🤝", span: "" },
  { t: "Floor plan for the venue", d: "A read-only, always up-to-date link for your venue and caterer.", icon: "🗺️", span: "col-span-2" },
  { t: "Live countdown", d: "Days, hours and minutes to the big moment, right on your page.", icon: "⏳", span: "" },
];

const OCCASIONS = [
  { t: "Weddings", d: "Ceremony, reception, after-party: RSVPs for each.", bg: "bg-blush", inverse: false },
  { t: "Bar & Bat Mitzvahs", d: "Service, kiddush and party, with a kids' table that runs itself.", bg: "bg-marigold", inverse: false },
  { t: "Quinceañeras", d: "Misa, recepción and the court of honor, all in one place.", bg: "bg-olive text-linen", inverse: true },
  { t: "Brit Milahs", d: "Short notice? Invite everyone by WhatsApp in minutes.", bg: "bg-aubergine text-linen", inverse: true },
  { t: "Birthdays & anniversaries", d: "From a surprise 50th to a 25th anniversary dinner.", bg: "bg-white ring-1 ring-stone-200", inverse: false },
];

const FAQ = [
  ["Do my guests need to download an app?", "No. Guests just open their personal link on any phone or computer and reply in seconds, or tap Yes, No or Maybe right inside WhatsApp."],
  ["Can each family member answer separately?", "Yes. Every household gets one link, and inside it each person can say yes or no to each part of the celebration and choose a meal."],
  ["Is it only for weddings?", "Not at all. Celebrate is made for bar and bat mitzvahs, quinceañeras, brit milahs, birthdays, anniversaries and anything else worth gathering for."],
  ["Do I have to use the seating chart?", "Only if you want to. Many celebrations don't need assigned seats, so it's there when you need it and out of the way when you don't."],
  ["Can my partner or planner help?", "Yes. Invite co-hosts to edit with you, or give someone view-only access."],
];

export default function Home() {
  return (
    <main className="min-h-screen overflow-x-clip">
      {/* nav */}
      <header className="sticky top-0 z-40 bg-linen/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/" aria-label="Celebrate home"><Logo size={30} /></Link>
          <nav className="flex items-center gap-6 text-sm">
            <a href="#try" className="hidden font-medium text-stone-600 hover:text-aubergine md:inline">Try it</a>
            <a href="#how" className="hidden font-medium text-stone-600 hover:text-aubergine md:inline">How it works</a>
            <a href="#faq" className="hidden font-medium text-stone-600 hover:text-aubergine md:inline">FAQ</a>
            <Link href="/pricing" className="font-medium text-stone-600 hover:text-aubergine">Pricing</Link>
            <Link href="/login" className="font-medium text-stone-600 hover:text-aubergine">Log in</Link>
            <Link href="/start?from=nav" className="hidden rounded-full bg-aubergine px-4 py-2 font-semibold text-linen transition hover:scale-105 sm:inline">Get started</Link>
          </nav>
        </div>
      </header>

      {/* hero */}
      <section className="relative isolate">
        <div aria-hidden className="grain absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-20 px-6 pb-24 pt-12 md:grid-cols-[1.15fr_1fr] md:pt-20">
          <div>
            <p className="pop-in inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 shadow-sm ring-1 ring-stone-200">
              <span className="rounded-full bg-marigold px-2 py-0.5 text-aubergine">New</span> Day-of timeline, live on your phone
            </p>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.02] tracking-[-0.035em] text-balance md:text-7xl">
              Gather everyone you love.
            </h1>
            <p className="mt-6 max-w-xl text-xl leading-relaxed text-stone-600">
              The website, invitations, RSVPs, seating and day-of plan for your <RotatingOccasion />, all in one place.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/start?from=hero" className="rounded-full bg-aubergine px-7 py-3.5 font-semibold text-linen shadow-lg shadow-aubergine/20 transition hover:-translate-y-0.5 hover:shadow-xl">Create your page</Link>
              <a href="#try" className="group rounded-full bg-marigold px-7 py-3.5 font-semibold text-aubergine transition hover:-translate-y-0.5">
                Play with it <span className="inline-block transition group-hover:translate-y-0.5">↓</span>
              </a>
            </div>
            <div className="mt-10 flex items-center gap-4 text-sm text-stone-500">
              <span className="flex -space-x-2">
                {["#f29e38", "#6b7f5a", "#f4d6cf", "#2e1f3a"].map((c) => <span key={c} className="size-8 rounded-full ring-2 ring-linen" style={{ background: c }} />)}
              </span>
              No app to download. Guests reply from any phone.
            </div>
          </div>
          <HeroPhone />
        </div>
      </section>

      {/* marquee */}
      <section aria-label="Occasions" className="overflow-hidden border-y border-stone-200 bg-white py-5">
        <div className="marquee flex w-max gap-10">
          {[...MARQUEE, ...MARQUEE].map((o, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-display text-2xl font-semibold tracking-tight text-stone-700">
              {o}<Mark size={18} />
            </span>
          ))}
        </div>
      </section>

      {/* interactive explorer */}
      <section id="try" className="scroll-mt-16 bg-aubergine text-linen">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal>
            <p className="font-semibold uppercase tracking-[0.2em] text-marigold">Try it right here</p>
            <h2 className="mt-3 max-w-3xl font-display text-4xl font-bold tracking-tight text-balance md:text-6xl">Don&rsquo;t just read about it. Play with it.</h2>
            <p className="mt-4 max-w-2xl text-lg text-linen/70">Everything below is interactive: tap, drag and switch things around to see what you and your guests get.</p>
          </Reveal>
          <div className="mt-14">
            <FeatureExplorer />
          </div>
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-16 px-6 py-24">
        <Reveal>
          <h2 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-balance md:text-5xl">From the first invite to the last dance</h2>
        </Reveal>
        <div className="relative mt-14">
          <div aria-hidden className="absolute left-8 right-8 top-[3.25rem] hidden h-0.5 bg-[repeating-linear-gradient(90deg,var(--color-stone-300)_0_8px,transparent_8px_16px)] md:block" />
          <ol className="relative grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 150} className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-stone-200 transition hover:-translate-y-1 hover:shadow-xl">
                <span className="grid size-12 place-items-center rounded-2xl bg-marigold text-2xl">{s.icon}</span>
                <p className="mt-5 text-sm font-bold text-marigold-dark">Step {s.n}</p>
                <h3 className="mt-1 font-display text-2xl font-semibold tracking-tight">{s.t}</h3>
                <p className="mt-2 text-stone-600">{s.d}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* bento */}
      <section className="bg-blush/40">
        <div className="mx-auto max-w-6xl px-6 py-24">
          <Reveal>
            <h2 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-balance md:text-5xl">And all the little things that make it easy</h2>
          </Reveal>
          <div className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {MORE.map((m, i) => (
              <Reveal key={m.t} delay={(i % 4) * 80} className={`group rounded-3xl bg-white p-5 ring-1 sm:p-6 ring-stone-200 transition duration-300 hover:-translate-y-1 hover:shadow-xl ${m.span}`}>
                <span className="inline-block text-3xl transition duration-300 group-hover:-rotate-12 group-hover:scale-125">{m.icon}</span>
                <h3 className="mt-3 font-display text-lg font-semibold leading-tight tracking-tight sm:mt-4 sm:text-xl">{m.t}</h3>
                <p className="mt-1.5 text-sm text-stone-600">{m.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* occasions */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <Reveal>
          <h2 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-balance md:text-5xl">Made for every celebration</h2>
          <p className="mt-3 max-w-xl text-lg text-stone-600">Not every party needs a seating chart. Every party needs its people.</p>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {OCCASIONS.map((o, i) => (
            <Reveal key={o.t} delay={i * 90} className={`group flex min-h-40 flex-col sm:min-h-56 justify-between rounded-3xl p-6 transition duration-300 hover:-translate-y-2 hover:-rotate-1 hover:shadow-2xl ${o.bg}`}>
              <Mark size={34} variant={o.inverse ? "inverse" : "color"} className="transition duration-700 group-hover:rotate-[200deg]" />
              <div>
                <h3 className="font-display text-xl font-bold tracking-tight">{o.t}</h3>
                <p className="mt-1.5 text-sm opacity-80">{o.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* faq */}
      <section id="faq" className="scroll-mt-16 border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-24 md:grid-cols-[1fr_1.6fr]">
          <Reveal>
            <h2 className="font-display text-4xl font-bold tracking-tight text-balance md:text-5xl">Questions, answered</h2>
            <p className="mt-3 text-stone-600">Anything else? Write to us at <a className="font-semibold text-aubergine underline underline-offset-4" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          </Reveal>
          <div className="divide-y divide-stone-200 border-y border-stone-200">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
                  {q}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-linen text-xl transition group-open:rotate-45 group-open:bg-marigold">+</span>
                </summary>
                <p className="mt-3 pr-12 text-stone-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="px-4 pb-4 sm:px-6 sm:pb-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-aubergine px-8 py-20 text-center text-linen md:py-28">
          <div aria-hidden className="absolute -left-16 -top-16 opacity-20"><Mark size={260} variant="inverse" /></div>
          <div aria-hidden className="absolute -bottom-20 -right-10 opacity-20"><Mark size={300} variant="inverse" /></div>
          <Reveal className="relative">
            <Mark size={72} variant="inverse" animate className="mx-auto" />
            <h2 className="mx-auto mt-6 max-w-2xl font-display text-4xl font-bold tracking-tight text-balance md:text-6xl">Your guests are waiting to say yes.</h2>
            <p className="mx-auto mt-4 max-w-lg text-lg text-linen/70">Tell us about your celebration and we&rsquo;ll set up your page with you.</p>
            <Link href="/start?from=cta" className="mt-10 inline-block rounded-full bg-marigold px-9 py-4 text-lg font-semibold text-aubergine transition hover:-translate-y-0.5 hover:shadow-[0_10px_40px_-5px_rgba(242,158,56,.6)]">Create your page</Link>
          </Reveal>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-10 text-sm text-stone-500">
        <Logo size={22} />
        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href={`mailto:${CONTACT}`} className="hover:text-aubergine">{CONTACT}</a>
          <Link href="/privacy" className="hover:text-aubergine">Privacy</Link>
          <Link href="/terms" className="hover:text-aubergine">Terms</Link>
        </nav>
        <span>© {new Date().getFullYear()} Celebrate</span>
      </footer>
    </main>
  );
}
