/* Covers for the Riviera, Heirloom, Desert Boho, Rosé, Paradise and Ginkgo templates. */
import type { CSSProperties } from "react";
import { fmtDate, HeroLogo, monogram, splitNames, type HeroProps } from "./kit";
import { DeckleFilter, FloralCluster, Flourish, GinkgoBranch, LemonSprig, Laurel, PalmFrond, Pampas, SunBurst, TileBand, Tiles, Waves } from "./ornaments";

const d = (n: number) => ({ "--d": n }) as CSSProperties;

export function roman(n: number): string {
  const map: [number, string][] = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let out = "";
  for (const [v, r] of map) while (n >= v) { out += r; n -= v; }
  return out;
}

/* ---------------- Riviera ---------------- */
export function RivieraHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="relative flex min-h-[var(--site-vh)] flex-col overflow-hidden" style={{ background: "linear-gradient(180deg, var(--site-bg) 0%, var(--site-bg) 55%, var(--site-muted) 100%)" }}>
      <TileBand className="mt-16 shrink-0" />
      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-14 @3xl:grid-cols-[1.1fr_1fr] @3xl:gap-16 @3xl:px-12">
        <div className="text-center @3xl:text-left">
          <HeroLogo src={logo} d={0} className="mb-6 h-20 @3xl:!mx-0 @3xl:h-24" />
          <p className="in s-font text-[clamp(2.2rem,6cqw,3.2rem)] leading-none" style={{ ...d(0), color: "var(--site-accent)" }}>
            {household ? `Dear ${household}` : s.subtitle || "We're getting married"}
          </p>
          <h1 className="h-font mt-4 text-[clamp(3.4rem,11cqw,7.4rem)] font-normal leading-[.92] tracking-[-.01em]">
            <span className="in block" style={d(1)}>{a}</span>
            {b && <span className="in block" style={d(2)}><span className="s-font mr-[.12em] align-[-.08em] text-[1.05em] leading-[0]" style={{ color: "var(--site-accent)" }}>&amp;</span>{b}</span>}
          </h1>
          {event.date && (
            <p className="in eyebrow mt-8 flex items-center justify-center gap-3 @3xl:justify-start" style={d(3)}>
              <span className="h-2 w-2 rotate-45" style={{ background: "var(--site-accent)" }} />
              {fmtDate(event.date, event.locale)}
              <span className="h-2 w-2 rotate-45" style={{ background: "var(--site-accent)" }} />
            </p>
          )}
          {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={d(4)}>RSVP</a>}
        </div>
        <div className="in relative mx-auto w-[min(76cqw,25rem)]" style={d(2)}>
          <div className="relative rounded-t-[999px] p-[18px] shadow-[0_30px_60px_-30px_color-mix(in_oklab,var(--site-accent)_60%,transparent)]" style={{ background: "var(--site-accent)" }}>
            <Tiles size={22} className="absolute inset-[3px] h-[calc(100%-6px)] w-[calc(100%-6px)]" style={{ clipPath: "inset(0 round 999px 999px 0 0)" }} />
            <div className="relative overflow-hidden rounded-t-[999px] ring-[3px] ring-[var(--site-accent)]">
              {s.imageUrl ? <img src={s.imageUrl} alt="" className="zoom aspect-[4/5] w-full object-cover" />
                : <div className="relative grid aspect-[4/5] w-full place-items-center">
                  <Tiles size={52} className="absolute inset-0 h-full w-full" />
                  <span className="h-font relative grid aspect-square w-[62%] place-items-center rounded-full text-[clamp(2.2rem,8cqw,3.6rem)] shadow-[0_0_0_4px_var(--site-bg),0_0_0_6px_var(--site-accent)]" style={{ background: "var(--site-bg)", color: "var(--site-accent)" }}>{monogram(names)}</span>
                </div>}
            </div>
          </div>
          <LemonSprig className="sway pointer-events-none absolute -left-10 -top-4 w-36 -rotate-12 @3xl:-left-16 @3xl:w-44" />
          <LemonSprig className="pointer-events-none absolute -bottom-8 -right-8 w-32 rotate-[160deg] @3xl:-right-14 @3xl:w-40" />
        </div>
      </div>
      <TileBand className="shrink-0" />
    </header>
  );
}

/* ---------------- Heirloom ---------------- */
export function VintageHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="relative flex min-h-[var(--site-vh)] items-center justify-center px-4 pb-14 pt-24 @3xl:px-8 @3xl:pb-10 @3xl:pt-20" style={{ background: "var(--site-muted)" }}>
      <DeckleFilter />
      <div className="in relative w-full max-w-2xl" style={d(0)}>
        <div className="absolute inset-0 shadow-[0_25px_50px_-30px_rgb(60_40_20/.5)]" style={{ background: "var(--site-bg)", filter: "url(#hl-deckle)" }} />
        <div className="paper absolute inset-0" style={{ filter: "url(#hl-deckle)" }} />
        <div className="hl-frame relative m-4 px-5 py-10 text-center @3xl:m-6 @3xl:px-12 @3xl:py-9">
          <HeroLogo src={logo} d={1} className="mb-6 h-20 @3xl:h-24" />
          <Flourish className="in mx-auto h-5 w-44" />
          <p className="in s-font mt-5 text-[1.05rem] tracking-[.12em] opacity-80" style={d(1)}>
            {household ? `The pleasure of your company, ${household}` : s.subtitle || "Together with their families"}
          </p>
          <div className="in relative mx-auto mt-8 w-[min(52cqw,15rem)] @3xl:mt-6 @3xl:w-[11rem]" style={d(2)}>
            <Laurel className="pointer-events-none absolute -left-[16%] -top-[6%] h-[115%] w-[132%]" />
            <div className="relative rounded-[50%] p-[5px]" style={{ border: "1px solid var(--site-accent)" }}>
              <div className="overflow-hidden rounded-[50%]" style={{ outline: "3px double var(--site-accent)", outlineOffset: "-1px" }}>
                {s.imageUrl ? <img src={s.imageUrl} alt="" className="aspect-[4/5] w-full object-cover [filter:sepia(.25)_saturate(.9)]" />
                  : <div className="grid aspect-[4/5] w-full place-items-center" style={{ background: "var(--site-muted)" }}>
                    <span className="h-font text-[clamp(2.4rem,9cqw,3.6rem)] italic" style={{ color: "var(--site-accent)" }}>{monogram(names)}</span>
                  </div>}
              </div>
            </div>
          </div>
          <h1 className="h-font mt-10 text-[clamp(2.8rem,9cqw,4.2rem)] font-normal leading-[1.02] @3xl:mt-7">
            <span className="in block italic" style={d(3)}>{a}</span>
            {b && <>
              <span className="in s-font my-1 block text-[.36em] tracking-[.3em]" style={{ ...d(3), color: "var(--site-accent)" }}>and</span>
              <span className="in block italic" style={d(4)}>{b}</span>
            </>}
          </h1>
          <Flourish className="in mx-auto mt-7 h-5 w-36 rotate-180 @3xl:mt-5" />
          {event.date && <p className="in s-font mt-6 text-lg tracking-[.14em] @3xl:mt-4" style={d(5)}>{fmtDate(event.date, event.locale)}</p>}
          {rsvpCta && <a href="#rsvp" className="btn in mt-8 @3xl:mt-6" style={d(6)}>Kindly reply</a>}
        </div>
      </div>
    </header>
  );
}

/* ---------------- Desert Boho ---------------- */
export function BohoHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="relative flex min-h-[var(--site-vh)] flex-col items-center justify-center overflow-hidden px-6 pb-16 pt-24 text-center">
      <div className="pointer-events-none absolute left-1/2 top-[34%] h-[110cqw] w-[110cqw] -translate-x-1/2 -translate-y-1/2 rounded-full @3xl:h-[62cqw] @3xl:w-[62cqw]" style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--site-accent) 16%, transparent) 0 55%, transparent 56%)" }} />
      <Pampas className="sway pointer-events-none absolute -left-14 bottom-0 h-[36%] opacity-80 @3xl:left-[6%] @3xl:h-[62%] @3xl:opacity-90" />
      <Pampas className="sway pointer-events-none absolute -right-14 bottom-0 h-[32%] -scale-x-100 opacity-80 @3xl:right-[6%] @3xl:h-[56%] @3xl:opacity-90" style={{ animationDelay: "-3s" }} />
      <HeroLogo src={logo} d={0} className="relative mb-6 h-20 @3xl:h-24" />
      <div className="in relative w-[min(70cqw,20rem)] @3xl:w-[min(28cqw,19rem)]" style={d(0)}>
        <div className="rounded-t-[999px] px-[7px] pt-[7px]" style={{ background: "var(--site-accent)" }}>
          <div className="rounded-t-[999px] px-[4px] pt-[4px]" style={{ background: "var(--site-bg)" }}>
            <div className="rounded-t-[999px] px-[7px] pt-[7px]" style={{ background: "color-mix(in oklab, var(--site-accent) 58%, var(--site-bg))" }}>
              <div className="rounded-t-[999px] px-[4px] pt-[4px]" style={{ background: "var(--site-bg)" }}>
                <div className="rounded-t-[999px] px-[7px] pt-[7px]" style={{ background: "color-mix(in oklab, var(--site-accent) 30%, var(--site-bg))" }}>
                  <div className="overflow-hidden rounded-t-[999px] border-[4px] border-b-0" style={{ borderColor: "var(--site-bg)", background: "var(--site-muted)" }}>
                    {s.imageUrl ? <img src={s.imageUrl} alt="" className="zoom aspect-[3/4] w-full object-cover" />
                      : <div className="relative aspect-[3/4] w-full" style={{ background: "linear-gradient(180deg, var(--site-muted), color-mix(in oklab, var(--site-accent) 30%, var(--site-muted)))" }}>
                        <SunBurst className="absolute left-1/2 top-[30%] w-[38%] -translate-x-1/2" />
                        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[38%] w-full" aria-hidden>
                          <path d="M0 22 C20 10 34 12 50 22 S80 30 100 16 V40 H0Z" fill="color-mix(in oklab, var(--site-accent) 55%, var(--site-bg))" />
                          <path d="M0 30 C24 22 40 26 58 32 S86 34 100 28 V40 H0Z" fill="var(--site-accent)" />
                        </svg>
                      </div>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="in eyebrow relative mt-10" style={d(1)}>{household ? `Dear ${household}` : s.subtitle || "Come celebrate with us"}</p>
      <h1 className="h-font relative mt-4 text-[clamp(2.9rem,11cqw,6.8rem)] font-normal leading-[.98]">
        <span className="in inline-block" style={d(2)}>{a}</span>
        {b && <>
          <span className="in s-font mx-[.18em] block text-[1em] leading-[.8] @3xl:inline-block" style={{ ...d(3), color: "var(--site-accent)" }}>&amp;</span>
          <span className="in inline-block" style={d(4)}>{b}</span>
        </>}
      </h1>
      {event.date && (
        <p className="in relative mt-7 flex items-center gap-3 text-[.95rem] font-medium uppercase tracking-[.28em]" style={d(5)}>
          <SunBurst className="h-5 w-5" />{fmtDate(event.date, event.locale, { month: "long", day: "numeric", year: "numeric" })}<SunBurst className="h-5 w-5" />
        </p>
      )}
      {rsvpCta && <a href="#rsvp" className="btn in relative mt-9" style={d(6)}>RSVP</a>}
    </header>
  );
}

/* ---------------- Rosé ---------------- */
export function RomanticHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  const line = household ? `Dear ${household}` : s.subtitle || "Join us to celebrate love";
  return (
    <header className="relative flex min-h-[var(--site-vh)] items-center overflow-hidden px-6 pb-16 pt-24 @3xl:px-12">
      <div className="relative mx-auto grid w-full max-w-5xl items-center @3xl:grid-cols-[1fr_minmax(0,23rem)]">
        <div className="in relative order-1 mx-auto w-[min(66cqw,20rem)] @3xl:order-2 @3xl:w-full" style={d(1)}>
          <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-t-[999px] border @3xl:translate-x-5 @3xl:translate-y-5" style={{ borderColor: "var(--site-accent)" }} />
          <div className="relative overflow-hidden rounded-t-[999px]" style={{ background: "var(--site-muted)" }}>
            {s.imageUrl ? <img src={s.imageUrl} alt="" className="zoom aspect-[3/4] w-full object-cover" />
              : <div className="grid aspect-[3/4] w-full place-items-center" style={{ background: "radial-gradient(circle at 50% 40%, color-mix(in oklab, var(--site-accent) 22%, var(--site-bg)), var(--site-muted) 70%)" }}>
                <span className="s-font -mt-[38%] text-[clamp(3.4rem,13cqw,6rem)] opacity-80" style={{ color: "var(--site-accent)" }}>{monogram(names).replace(/\s/g, "")}</span>
              </div>}
            <div className="absolute inset-0 @3xl:hidden" style={{ background: "linear-gradient(180deg, transparent 58%, var(--site-bg) 99%)" }} />
            <div className="absolute inset-0 hidden @3xl:block" style={{ background: "radial-gradient(ellipse 70% 40% at 0% 56%, var(--site-bg) 15%, transparent 100%)" }} />
          </div>
          <FloralCluster className="pointer-events-none absolute -left-[22%] -top-[12%] w-[62%] -scale-x-100 rotate-[150deg]" />
          <FloralCluster className="pointer-events-none absolute -right-[26%] top-[34%] w-[62%] @3xl:-bottom-[12%] @3xl:-right-[24%] @3xl:top-auto @3xl:w-[70%]" />
        </div>
        <div className="relative z-10 order-2 -mt-[14cqw] text-center @3xl:order-1 @3xl:mt-0 @3xl:text-left">
          <HeroLogo src={logo} d={0} className="mb-4 h-20 @3xl:!mx-0 @3xl:h-24" />
          <p className="in eyebrow hidden @3xl:block" style={d(0)}>{line}</p>
          <h1 className="s-font text-[clamp(4.4rem,18cqw,9.5rem)] font-normal leading-[.84] @3xl:mt-5 @3xl:-mr-[16cqw]">
            <span className="in block" style={d(1)}>{a}</span>
            {b && <span className="in block pl-[8cqw] @3xl:pl-[17cqw]" style={d(2)}><span className="mr-[.12em] text-[.72em]" style={{ color: "var(--site-accent)" }}>&amp;</span>{b}</span>}
          </h1>
          <p className="in eyebrow mt-5 @3xl:hidden" style={d(3)}>{line}</p>
          {event.date && (
            <p className="in h-font mt-3 text-[1.15rem] italic tracking-wide @3xl:mt-8 @3xl:text-2xl" style={d(3)}>
              {fmtDate(event.date, event.locale)}
            </p>
          )}
          {rsvpCta && <a href="#rsvp" className="btn in mt-8" style={d(4)}>RSVP</a>}
        </div>
      </div>
    </header>
  );
}

/* ---------------- Paradise ---------------- */
export function TropicalHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  const img = !!s.imageUrl;
  const frond = img ? "rgb(6 32 26 / .62)" : "color-mix(in oklab, var(--site-accent) 34%, transparent)";
  return (
    <header className={`relative flex min-h-[var(--site-vh)] items-center justify-center overflow-hidden px-6 pb-32 pt-28 text-center ${img ? "text-white" : ""}`}
      style={img ? undefined : { background: "linear-gradient(180deg, var(--site-muted) 0%, var(--site-bg) 85%)" }}>
      {img ? <>
        <img src={s.imageUrl} alt="" className="parallax absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(0 0 0 / calc(var(--site-overlay) * .9)) 0%, color-mix(in oklab, var(--site-accent) calc(var(--site-overlay) * 80%), transparent) 55%, rgb(0 0 0 / calc(var(--site-overlay) * 1.2)) 100%)" }} />
      </> : <div className="pointer-events-none absolute left-1/2 top-[40%] h-[80cqw] w-[80cqw] -translate-x-1/2 -translate-y-1/2 rounded-full @3xl:h-[40cqw] @3xl:w-[40cqw]" style={{ background: "radial-gradient(circle, color-mix(in oklab, #f6c77a 50%, var(--site-bg)) 0, color-mix(in oklab, #f6c77a 22%, transparent) 42%, transparent 68%)" }} />}
      <PalmFrond color={frond} turn={98} className="frond pointer-events-none absolute -left-[12cqw] -top-[4cqw] w-[56cqw] @3xl:-left-[3cqw] @3xl:-top-[3cqw] @3xl:w-[33cqw]" style={{ transformOrigin: "12% 0" }} />
      <PalmFrond color={frond} turn={98} flip className="frond pointer-events-none absolute -right-[14cqw] -top-[8cqw] w-[50cqw] @3xl:-right-[3cqw] @3xl:-top-[4cqw] @3xl:w-[30cqw]" style={{ transformOrigin: "88% 0", animationDelay: "-3s" }} />
      <PalmFrond color={frond} turn={-8} className="frond pointer-events-none absolute -bottom-[2cqw] -left-[5cqw] hidden w-[22cqw] opacity-80 @3xl:block" style={{ transformOrigin: "8% 100%", animationDelay: "-5s" }} />
      <PalmFrond color={frond} turn={-8} flip className="frond pointer-events-none absolute -bottom-[3cqw] -right-[4cqw] hidden w-[18cqw] opacity-70 @3xl:block" style={{ transformOrigin: "92% 100%", animationDelay: "-1s" }} />
      <div className="relative max-w-3xl">
        <HeroLogo src={logo} d={0} className="mb-8 h-24 @3xl:h-32" />
        <p className="in eyebrow" style={d(0)}>{household ? `Aloha, ${household}` : s.subtitle || "Join us in paradise"}</p>
        <h1 className="h-font mt-6 text-[clamp(2.6rem,10cqw,6.4rem)] font-normal uppercase leading-[1] tracking-[.12em]">
          <span className="in block" style={d(1)}>{a}</span>
          {b && <>
            <span className="in s-font block text-[1.3em] normal-case leading-[.7] tracking-normal" style={{ ...d(2), color: img ? undefined : "var(--site-accent)" }}>&amp;</span>
            <span className="in block" style={d(3)}>{b}</span>
          </>}
        </h1>
        {event.date && (
          <p className="in mt-8 flex items-center justify-center gap-4 text-sm uppercase tracking-[.3em] opacity-90" style={d(4)}>
            <span className="h-px w-8 bg-current opacity-60" />{fmtDate(event.date, event.locale, { month: "long", day: "numeric", year: "numeric" })}<span className="h-px w-8 bg-current opacity-60" />
          </p>
        )}
        {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={d(5)}>RSVP</a>}
      </div>
      <Waves className="absolute inset-x-0 bottom-0 h-16 w-full @3xl:h-24" />
    </header>
  );
}

/* ---------------- Ginkgo ---------------- */
export function GinkgoHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="paper relative flex min-h-[var(--site-vh)] items-center overflow-hidden px-7 pb-[30cqw] pt-[60cqw] @3xl:px-[8cqw] @3xl:pb-24 @3xl:pt-28">
      <GinkgoBranch className="pointer-events-none absolute -right-[10cqw] -top-[6cqw] w-[78cqw] @3xl:-right-[4cqw] @3xl:-top-[5cqw] @3xl:w-[33cqw]" />
      <GinkgoBranch variant={1} className="pointer-events-none absolute -bottom-[8cqw] -right-[8cqw] w-[56cqw] -scale-y-100 @3xl:-bottom-[2cqw] @3xl:-right-[2cqw] @3xl:w-[28cqw]" />
      <GinkgoBranch variant={1} className="pointer-events-none absolute -bottom-[6cqw] -left-[10cqw] w-[50cqw] rotate-180 @3xl:-bottom-[2cqw] @3xl:-left-[3cqw] @3xl:w-[24cqw]" />
      <div className={`relative mx-auto grid w-full max-w-6xl items-center gap-12 ${s.imageUrl ? "@3xl:grid-cols-[1fr_minmax(0,22rem)] @3xl:gap-16" : ""}`}>
        <div>
          <HeroLogo src={logo} d={0} className="mb-8 h-20 @3xl:!mx-0 @3xl:h-24" />
          <p className="in eyebrow" style={d(0)}>{household ? `Dear ${household}` : s.subtitle || "Together with their families"}</p>
          <h1 className="h-font mt-6 text-[clamp(2.3rem,11.5cqw,7.6rem)] font-medium uppercase leading-[.98] tracking-[.005em]">
            <span className="in inline-block" style={d(1)}>{a}</span>
            {b && <> <span className="in s-font inline-block px-[.04em] align-[.04em] text-[.78em] normal-case italic" style={d(2)}>&amp;</span> <span className="in inline-block" style={d(3)}>{b}</span></>}
          </h1>
          <div className="in mt-8 h-px w-20" style={{ ...d(4), background: "var(--site-accent)" }} />
          {event.date && <p className="in mt-6 text-[clamp(1.15rem,3.6cqw,1.5rem)] tracking-[.01em]" style={d(4)}>{fmtDate(event.date, event.locale)}</p>}
          {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={d(5)}>Kindly reply</a>}
        </div>
        {s.imageUrl && (
          <div className="in relative mx-auto w-[min(74cqw,22rem)] @3xl:mx-0 @3xl:w-full" style={d(2)}>
            <div className="gk-plate p-3"><img src={s.imageUrl} alt="" className="zoom aspect-[4/5] w-full object-cover" /></div>
          </div>
        )}
      </div>
    </header>
  );
}
