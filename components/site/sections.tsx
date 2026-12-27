import Link from "next/link";
import "./site.css";
import type { CSSProperties, ReactNode } from "react";
import { menuLinks, safeHref, safeUrl, videoEmbed, type SiteSection } from "@/lib/site/schema";
import { fontsHref, onColor, styleVars, type ResolvedStyle, type TemplateId } from "@/lib/site/templates";
import type { RsvpStatus, SessionRow } from "@/lib/types";
import { Countdown } from "./countdown";
import { MobileMenu } from "./mobile-menu";
import { Gallery } from "./gallery";
import { RsvpForm } from "./rsvp-form";
import { TextUpdates } from "./text-updates";
import { RsvpSaved } from "./rsvp-saved";
import { textBlocks } from "@/lib/site/rich-text";
import { EntryPass, type EntryPassData } from "./entry-pass";
import { fmtDate, HeroLogo, monogram, splitNames, type HeroProps, type HeroSection, type SiteEvent } from "./kit";
import { BohoHero, GinkgoHero, RivieraHero, RomanticHero, TropicalHero, VintageHero, roman } from "./heroes";
import { BloomRule, Flourish, GinkgoPair, PalmCrown, Rainbow, TileBand, TileMedallion } from "./ornaments";

export type { SiteEvent };

export interface RsvpData {
  token: string;
  householdName: string;
  plusOnesLeft: number;
  /** `sessions`: ids of the events this person is invited to. */
  guests: { id: string; name: string; dietary: string; meal: string; statuses: Record<string, RsvpStatus>; sessions: string[] }[];
  mealOptions: string[];
  questions: { id: string; label: string; kind: "text" | "select"; options: string[] }[];
  answers: Record<string, string>;
  /** Present when the event can send texts: lets the household sign up for text updates. */
  texts?: { hosts: string; signedUp: boolean; phoneEnding: string | null } | null;
}


/* ---------------- Ornaments ---------------- */
function Sprig({ className = "", flip }: { className?: string; flip?: boolean }) {
  return (
    <svg viewBox="0 0 120 220" fill="none" stroke="var(--site-accent)" strokeWidth="1.4" strokeLinecap="round" className={`draw ${className}`} style={flip ? { transform: "scaleX(-1)" } : undefined} aria-hidden>
      <path pathLength={1} d="M60 215 C58 160 62 110 60 10" />
      {[30, 60, 90, 120, 150, 180].map((y, i) => (
        <g key={y}>
          <path pathLength={1} d={`M60 ${y + 10} C ${i % 2 ? 90 : 30} ${y - 5}, ${i % 2 ? 105 : 15} ${y - 20}, ${i % 2 ? 98 : 22} ${y - 30} C ${i % 2 ? 80 : 40} ${y - 25}, 64 ${y - 10}, 60 ${y + 10}`} fill="color-mix(in oklab, var(--site-accent) 18%, transparent)" />
        </g>
      ))}
    </svg>
  );
}
function Leaf() {
  return (
    <svg viewBox="0 0 80 24" className="mx-auto mb-5 h-6 w-20" fill="none" stroke="var(--site-accent)" strokeWidth="1.2" aria-hidden>
      <path d="M2 12 H30 M50 12 H78" />
      <path d="M40 3 C46 8 46 16 40 21 C34 16 34 8 40 3Z" fill="color-mix(in oklab, var(--site-accent) 25%, transparent)" />
    </svg>
  );
}
function Deco({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 20" className={`h-4 w-40 ${className}`} fill="none" stroke="var(--site-accent)" strokeWidth="1" aria-hidden>
      <path d="M0 10 H80 M120 10 H200 M84 10 L100 2 L116 10 L100 18 Z M92 10 L100 6 L108 10 L100 14 Z" />
    </svg>
  );
}
function DecoCorner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 60" className={`absolute h-12 w-12 ${className}`} fill="none" stroke="var(--site-accent)" strokeWidth="1" aria-hidden>
      <path d="M0 30 V0 H30 M8 30 V8 H30 M16 22 L22 16 L28 22 L22 28 Z" />
    </svg>
  );
}

/* ---------------- Heroes ---------------- */
function EditorialHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  const img = !!s.imageUrl;
  return (
    <header className={`relative flex min-h-[var(--site-vh)] flex-col justify-end overflow-hidden px-6 pb-12 pt-28 @3xl:px-12 ${img ? "text-white" : ""}`}>
      {img && <>
        <img src={s.imageUrl} alt="" className="zoom absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgb(0 0 0 / calc(var(--site-overlay) * .6)) 0%, rgb(0 0 0 / var(--site-overlay)) 100%)" }} />
      </>}
      <div className="relative">
        <HeroLogo src={logo} d={0} className="!mx-0 mb-8 h-20 @3xl:h-28" />
        <div className="in eyebrow flex items-center gap-4" style={{ "--d": 0 } as CSSProperties}>
          <span>{household ? `Dear ${household}` : s.subtitle || "The wedding of"}</span><span className="h-px flex-1 bg-current opacity-40" />
          {event.date && <span>{fmtDate(event.date, event.locale, { month: "short", day: "numeric", year: "numeric" })}</span>}
        </div>
        <h1 className="h-font mt-6 text-[clamp(3.5rem,15cqw,13rem)] font-normal uppercase leading-[.86] tracking-[-.03em]">
          <span className="in block" style={{ "--d": 1 } as CSSProperties}>{a}</span>
          {b && <span className="in flex items-end gap-[3cqw]" style={{ "--d": 2 } as CSSProperties}><span className="text-[.5em] normal-case italic" style={{ color: img ? undefined : "var(--site-accent)" }}>&amp;</span>{b}</span>}
        </h1>
        <div className="in mt-8 flex flex-wrap items-center justify-between gap-6" style={{ "--d": 3 } as CSSProperties}>
          {household && s.subtitle ? <p className="max-w-md text-lg opacity-90">{s.subtitle}</p> : <span />}
          {rsvpCta && <a href="#rsvp" className="btn">RSVP</a>}
        </div>
      </div>
    </header>
  );
}

function GardenHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="relative flex min-h-[var(--site-vh)] flex-col items-center justify-center overflow-hidden px-6 pb-16 pt-28 text-center">
      <Sprig className="sway pointer-events-none absolute -left-6 top-24 h-64 opacity-70 @3xl:left-[8%] @3xl:h-96" />
      <Sprig flip className="sway pointer-events-none absolute -right-6 bottom-10 h-64 opacity-70 @3xl:right-[8%] @3xl:h-96" />
      {household && <p className="in eyebrow mb-6" style={{ "--d": 0 } as CSSProperties}>Dear {household}</p>}
      {s.imageUrl ? (
        <div className="in arch relative w-[min(72cqw,22rem)] overflow-hidden p-2" style={{ "--d": 0, border: "1px solid color-mix(in oklab, var(--site-accent) 50%, transparent)" } as CSSProperties}>
          <img src={s.imageUrl} alt="" className="arch zoom aspect-[3/4] w-full object-cover" />
        </div>
      ) : logo ? null : <Leaf />}
      <HeroLogo src={logo} d={1} className={s.imageUrl ? "mt-8 h-24 @3xl:h-28" : "h-40 @3xl:h-52"} />
      <h1 className="h-font in mt-10 text-[clamp(3rem,11cqw,7.5rem)] font-normal italic leading-[.95]" style={{ "--d": 1 } as CSSProperties}>
        {b ? <>{a} <span className="not-italic" style={{ color: "var(--site-accent)" }}>&amp;</span> {b}</> : a}
      </h1>
      {s.subtitle && <p className="in mt-5 text-lg opacity-80" style={{ "--d": 2 } as CSSProperties}>{s.subtitle}</p>}
      {event.date && (
        <p className="in eyebrow mt-6 flex items-center gap-4" style={{ "--d": 3 } as CSSProperties}>
          <span className="h-px w-10 bg-current" />{fmtDate(event.date, event.locale)}<span className="h-px w-10 bg-current" />
        </p>
      )}
      {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={{ "--d": 4 } as CSSProperties}>RSVP</a>}
    </header>
  );
}

function MinimalHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const parts = splitNames(names);
  const d = event.date ? new Date(event.date + "T12:00:00") : null;
  return (
    <header className="grid min-h-[var(--site-vh)] @3xl:grid-cols-2">
      <div className="flex flex-col justify-between gap-12 px-6 pb-10 pt-24 @3xl:px-12 @3xl:pb-14">
        <p className="in eyebrow" style={{ "--d": 0 } as CSSProperties}>{household ? `For ${household}` : s.subtitle || "Save the date"}</p>
        <h1 className="h-font text-[clamp(3.2rem,12cqw,9rem)] font-bold leading-[.88] tracking-[-.05em] @3xl:text-[clamp(3rem,7.5cqw,9rem)]">
          {parts.map((p, i) => <span key={i} className="in block" style={{ "--d": i + 1 } as CSSProperties}>{p}{i === 0 && parts.length === 2 && <span style={{ color: "var(--site-accent)" }}>&nbsp;+</span>}</span>)}
        </h1>
        <div className="in flex flex-wrap items-end justify-between gap-6" style={{ "--d": 3 } as CSSProperties}>
          {d && <div className="h-font text-[clamp(1.6rem,5cqw,3rem)] font-semibold tabular-nums tracking-tight @3xl:text-[clamp(1.4rem,3cqw,2.6rem)]">
            {String(d.getMonth() + 1).padStart(2, "0")}.{String(d.getDate()).padStart(2, "0")}.{String(d.getFullYear()).slice(2)}
          </div>}
          {rsvpCta && <a href="#rsvp" className="btn">RSVP →</a>}
        </div>
      </div>
      <div className="relative min-h-[55vh] overflow-hidden @3xl:min-h-0" style={{ background: "var(--site-muted)" }}>
        {s.imageUrl
          ? <img src={s.imageUrl} alt="" className="zoom absolute inset-0 h-full w-full object-cover" />
          : logo ? <div className="absolute inset-0 grid place-items-center p-10"><HeroLogo src={logo} d={2} className="h-[min(60%,26rem)]" /></div>
          : <div className="h-font absolute inset-0 grid place-items-center text-[30cqw] font-bold leading-none opacity-[.07] @3xl:text-[18cqw]">{monogram(names)}</div>}
      </div>
    </header>
  );
}

function GoldenHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  const img = !!s.imageUrl;
  return (
    <header className={`relative flex min-h-[var(--site-vh)] items-center justify-center overflow-hidden px-6 py-28 text-center ${img ? "text-white" : ""}`}>
      {img ? <>
        <img src={s.imageUrl} alt="" className="parallax absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--site-accent) calc(var(--site-overlay) * 100%), transparent) 0%, rgb(0 0 0 / calc(var(--site-overlay) * .3)) 45%, rgb(20 10 0 / calc(var(--site-overlay) * 1.4)) 100%)", mixBlendMode: "multiply" }} />
        <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 120%, color-mix(in oklab, var(--site-accent) 55%, transparent), transparent 60%)" }} />
      </> : <div className="sun pointer-events-none absolute left-1/2 top-[42%] h-[90cqw] w-[90cqw] -translate-x-1/2 -translate-y-1/2 rounded-full @3xl:h-[55cqw] @3xl:w-[55cqw]" />}
      <div className="relative">
        <HeroLogo src={logo} d={0} className="mb-8 h-28 @3xl:h-36" />
        <p className="in eyebrow" style={{ "--d": 0 } as CSSProperties}>{household ? `Dear ${household}, you're invited` : s.subtitle || "Join us"}</p>
        <h1 className="h-font mt-6 text-[clamp(3.4rem,13cqw,10rem)] font-normal italic leading-[.92] tracking-[-.02em]">
          <span className="in block" style={{ "--d": 1 } as CSSProperties}>{a}</span>
          {b && <><span className="in block text-[.45em] not-italic opacity-90" style={{ "--d": 2 } as CSSProperties}>and</span><span className="in block" style={{ "--d": 3 } as CSSProperties}>{b}</span></>}
        </h1>
        {event.date && <p className="in mt-8 text-lg tracking-wide opacity-90" style={{ "--d": 4 } as CSSProperties}>{fmtDate(event.date, event.locale)}</p>}
        {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={{ "--d": 5 } as CSSProperties}>Kindly RSVP</a>}
      </div>
    </header>
  );
}

function MidnightHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  return (
    <header className="relative flex min-h-[var(--site-vh)] items-center justify-center overflow-hidden px-5 py-28 text-center">
      {s.imageUrl && <>
        <img src={s.imageUrl} alt="" className="parallax absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: "color-mix(in oklab, var(--site-bg) calc(var(--site-overlay) * 100% + 20%), transparent)" }} />
      </>}
      <div className="stars absolute inset-0 opacity-70" />
      <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 30%, color-mix(in oklab, var(--site-accent) 14%, transparent), transparent 65%)" }} />
      <div className="in deco-frame relative w-full max-w-3xl px-6 py-14 @3xl:px-16 @3xl:py-20" style={{ "--d": 0 } as CSSProperties}>
        <DecoCorner className="left-2 top-2" /><DecoCorner className="right-2 top-2 rotate-90" />
        <DecoCorner className="bottom-2 right-2 rotate-180" /><DecoCorner className="bottom-2 left-2 -rotate-90" />
        <HeroLogo src={logo} d={1} className="mb-8 h-36 @3xl:h-56" />
        <p className="eyebrow">{household ? `The honour of your presence, ${household}` : s.subtitle || "Together with their families"}</p>
        <Deco className="mx-auto my-8" />
        <h1 className="h-font text-[clamp(2.4rem,9cqw,6.5rem)] leading-[1.02] tracking-[.06em]" style={{ color: "var(--site-accent)" }}>
          <span className="in block" style={{ "--d": 1 } as CSSProperties}>{a}</span>
          {b && <><span className="in my-2 block text-[.4em] tracking-[.4em] opacity-80" style={{ "--d": 2, color: "var(--site-fg)" } as CSSProperties}>&amp;</span><span className="in block" style={{ "--d": 3 } as CSSProperties}>{b}</span></>}
        </h1>
        <Deco className="mx-auto my-8" />
        {event.date && <p className="in text-sm uppercase tracking-[.35em]" style={{ "--d": 4 } as CSSProperties}>{fmtDate(event.date, event.locale)}</p>}
        {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={{ "--d": 5 } as CSSProperties}>RSVP</a>}
      </div>
    </header>
  );
}

/** Blank canvas: names and date, plain; with a photo it becomes a full-width banner. */
function CanvasHero({ s, names, event, rsvpCta, household, logo }: HeroProps) {
  const [a, b] = splitNames(names);
  const img = !!s.imageUrl;
  return (
    <header className={`relative flex min-h-[var(--site-vh)] items-center justify-center overflow-hidden px-6 py-28 text-center ${img ? "text-white" : ""}`}>
      {img && <>
        <img src={s.imageUrl} alt="" className="zoom absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0" style={{ background: "rgb(0 0 0 / var(--site-overlay))" }} />
      </>}
      <div className="relative">
        <HeroLogo src={logo} d={0} className="mb-8 h-24 @3xl:h-32" />
        <p className="in eyebrow" style={{ "--d": 0 } as CSSProperties}>{household ? `Dear ${household}` : s.subtitle || "We're getting married"}</p>
        <h1 className="h-font in mt-6 text-[clamp(3.2rem,11cqw,8.5rem)] font-normal leading-[.95]" style={{ "--d": 1 } as CSSProperties}>
          {b ? <>{a} <span style={{ color: img ? undefined : "var(--site-accent)" }}>&amp;</span> {b}</> : a}
        </h1>
        {event.date && <p className="in mt-6 text-lg opacity-90" style={{ "--d": 2 } as CSSProperties}>{fmtDate(event.date, event.locale)}</p>}
        {rsvpCta && <a href="#rsvp" className="btn in mt-10" style={{ "--d": 3 } as CSSProperties}>RSVP</a>}
      </div>
    </header>
  );
}

const PHOTO_COLS: Record<number, string> = { 1: "", 2: "grid-cols-2", 3: "grid-cols-2 @3xl:grid-cols-3", 4: "grid-cols-2 @3xl:grid-cols-4" };
const PHOTO_SHAPE = { portrait: "aspect-[4/5]", square: "aspect-square", landscape: "aspect-[3/2]" } as const;
/** In a 2-column card grid, the odd card left alone on the last row sits centred at one column's width. */
const LONE_LAST = "@3xl:col-span-2 @3xl:mx-auto @3xl:w-[calc(50%-0.75rem)]";
const loneLast = (k: number, total: number) => (total > 1 && total % 2 === 1 && k === total - 1 ? LONE_LAST : "");
const CARD_COLS: Record<number, string> = { 1: "mx-auto max-w-md", 2: "@3xl:grid-cols-2", 3: "@3xl:grid-cols-3" };

/** Button of a free block; only page anchors and web links become clickable. */
const HEX = /^#[0-9a-fA-F]{6}$/;
/**
 * Button of a free block; only page anchors and web links become clickable.
 * `color` = letters and border, `fill` = background ("transparent" = outline only); "" leaves the template's look.
 */
function BlockButton({ label, url, ghost, color = "", fill = "" }: { label: string; url: string; ghost?: boolean; color?: string; fill?: string }) {
  const href = safeHref(url);
  if (!label.trim() || !href) return null;
  const external = !href.startsWith("#");
  const ink = HEX.test(color) ? color : "";
  const solid = HEX.test(fill) ? fill : "";
  const outline = fill === "transparent" || (!solid && ghost);
  const custom = !!ink && !solid;
  // A solid fill is set inline so it holds on hover too; letters default to whatever reads on it.
  const style = solid
    ? ({ background: solid, color: ink || onColor(solid), borderColor: ink || solid } as CSSProperties)
    : custom ? ({ "--btn-c": ink, "--btn-on": onColor(ink) } as CSSProperties) : undefined;
  return <a href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
    className={`btn ${outline ? "btn-ghost" : ""} ${custom ? "btn-custom" : ""}`} style={style}>{label}</a>;
}

const HEROES: Record<TemplateId, (p: HeroProps) => ReactNode> = {
  canvas: CanvasHero, editorial: EditorialHero, garden: GardenHero, minimal: MinimalHero, golden: GoldenHero, midnight: MidnightHero,
  riviera: RivieraHero, vintage: VintageHero, boho: BohoHero, romantic: RomanticHero, tropical: TropicalHero, ginkgo: GinkgoHero,
};

/** Countdown eyebrow per template. */
const COUNTDOWN_LINE: Partial<Record<TemplateId, string>> = {
  golden: "Counting the sunsets",
  riviera: "Until we say sì",
  vintage: "Until the happy day",
  boho: "Counting down the desert days",
  romantic: "Until forever begins",
  tropical: "Counting the tides",
  ginkgo: "Counting the days",
};

/* ---------------- Section frame ---------------- */
function Section({ t, id, n, title, alt, children, wide }: { t: TemplateId; id: string; n: number; title?: string; alt: boolean; children: ReactNode; wide?: boolean }) {
  const cls = `sec ${alt ? "sec-alt" : ""}`;
  if (t === "minimal") {
    return (
      <section id={id} className={cls}>
        <div className="mx-auto grid max-w-6xl gap-10 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @3xl:gap-16">
          <div className="@3xl:sticky @3xl:top-24 @3xl:self-start">
            <div className="eyebrow mb-4 font-mono">({String(n).padStart(2, "0")})</div>
            {title && <h2 className="h-font sec-title rv">{title}</h2>}
          </div>
          <div className="rv min-w-0">{children}</div>
        </div>
      </section>
    );
  }
  const heading = title && (
    t === "editorial" ? (
      <div className="rv mb-14 @3xl:mb-20">
        <div className="eyebrow mb-5 flex items-center gap-4"><span style={{ color: "var(--site-accent)" }}>{String(n).padStart(2, "0")}</span><span className="h-px w-16 bg-current opacity-40" /></div>
        <h2 className="h-font sec-title">{title}</h2>
      </div>
    ) : t === "garden" ? (
      <div className="rv mb-12 text-center"><Leaf /><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "golden" ? (
      <div className="rv mb-12 text-center">
        <div className="mx-auto mb-5 h-3 w-3 rounded-full" style={{ background: "var(--site-accent)", boxShadow: "0 0 0 6px color-mix(in oklab, var(--site-accent) 20%, transparent)" }} />
        <h2 className="h-font sec-title">{title}</h2>
      </div>
    ) : t === "riviera" ? (
      <div className="rv mb-12 text-center"><TileMedallion className="mx-auto mb-4 h-12 w-12" /><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "vintage" ? (
      <div className="rv mb-12 text-center">
        <p className="s-font mb-3 text-sm tracking-[.3em]" style={{ color: "var(--site-accent)" }}>Chapter {roman(n)}</p>
        <h2 className="h-font sec-title">{title}</h2>
        <Flourish className="mx-auto mt-5 h-5 w-40" />
      </div>
    ) : t === "boho" ? (
      <div className="rv mb-12 text-center"><Rainbow className="mx-auto mb-5 w-16" /><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "romantic" ? (
      <div className="rv mb-12 text-center"><BloomRule className="mx-auto mb-3 w-40" /><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "canvas" ? (
      <div className="rv mb-12 text-center"><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "ginkgo" ? (
      <div className="rv mb-12 text-center"><GinkgoPair className="mx-auto mb-4 w-20" /><h2 className="h-font sec-title">{title}</h2></div>
    ) : t === "tropical" ? (
      <div className="rv mb-12 text-center">
        <PalmCrown className="mx-auto mb-3 w-24" />
        <h2 className="h-font sec-title">{title}</h2>
      </div>
    ) : (
      <div className="rv mb-14 text-center"><h2 className="h-font sec-title">{title}</h2><Deco className="mx-auto mt-6" /></div>
    )
  );
  return (
    <section id={id} className={cls}>
      {t === "riviera" && alt && <TileBand size={18} className="absolute inset-x-0 top-0" />}
      <div className={`mx-auto ${wide ? "max-w-6xl" : t === "editorial" ? "max-w-5xl" : "max-w-3xl"}`}>
        {heading}
        <div className="rv">{children}</div>
      </div>
    </section>
  );
}

/* ---------------- Page ---------------- */
export function SiteSections({ event, sessions, sections, style, rsvp, invalidToken, preview, vh, pass, device }: {
  event: SiteEvent; sessions: SessionRow[]; sections: SiteSection[]; style: ResolvedStyle; rsvp: RsvpData | null; invalidToken: boolean;
  /** Entry pass (QR + table) for a household with at least one "yes". */
  pass?: EntryPassData | null;
  /** Dashboard preview: placeholder RSVP card and a fixed "viewport" height for full-screen heroes. */
  preview?: boolean; vh?: string;
  /** Editor preview frame being shown. It can be narrower than a real desktop window, so it picks the banner photo explicitly. */
  device?: "desktop" | "phone";
}) {
  const t = style.template.id;
  const names = (sections.find((s) => s.type === "hero") as HeroSection | undefined)?.title || event.hosts || event.title;
  const hero = sections.find((s): s is HeroSection => s.type === "hero");
  const firstStart = sessions.find((s) => s.starts_at)?.starts_at ?? (event.date ? event.date + "T18:00:00" : null);
  const hasRsvp = sections.some((s) => s.type === "rsvp");
  const first = sections[0];
  // A page that opens with a picture-only banner (a designed cover): the menu gets its own bar above it
  // instead of sitting on top of the picture.
  const coverPicture = first?.type === "banner" && !!first.imageUrl && !first.title.trim() && !first.subtitle.trim() && !first.buttonLabel?.trim() && !first.button2Label?.trim();
  const darkNav = !coverPicture && ((!!hero?.imageUrl && (t === "editorial" || t === "golden" || t === "tropical" || t === "canvas"))
    || (first?.type === "banner" && !!first.imageUrl));
  const links = menuLinks(sections);
  const rows = t === "editorial" || t === "minimal";

  let alt = false, n = 0;
  return (
    <div className="site min-h-screen" data-t={t} data-device={device} style={{ ...styleVars(style), ...(darkNav ? { "--nav-fg0": "#fff" } : {}), ...(vh ? { "--site-vh": vh } : {}) } as CSSProperties}>
      <link rel="stylesheet" href={fontsHref(style.template.accentFont ? [style.headingFont, style.bodyFont, style.template.accentFont] : [style.headingFont, style.bodyFont])} precedence="site-fonts" />
      <nav className="site-nav" data-solid={coverPicture || undefined}>
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 px-6">
          <a href="#top" className="h-font text-lg tracking-wide" aria-label={names}>{style.logoUrl ? <img src={style.logoUrl} alt="" className="logo h-10 w-auto" /> : monogram(names)}</a>
          <div className="hidden min-w-0 items-center gap-6 text-[.72rem] uppercase tracking-[.2em] @3xl:flex">
            {links.map((l) => <a key={l.id} href={`#${l.id}`} className="whitespace-nowrap">{l.label}</a>)}
          </div>
          <div className="flex items-center gap-5">
            {hasRsvp && <a href="#rsvp" className="text-[.72rem] font-medium uppercase tracking-[.22em] underline decoration-[var(--site-accent)] decoration-2">RSVP</a>}
            {links.length > 0 && <MobileMenu links={links} />}
          </div>
        </div>
      </nav>
      <div id="top" />
      {rsvp && !preview && <RsvpSaved deadline={event.rsvpDeadline} />}
      {sections.map((s) => {
        if (s.type === "hero") {
          alt = true;
          const Hero = HEROES[t];
          return <Hero key={s.id} s={s} names={names} event={event} rsvpCta={hasRsvp} household={rsvp?.householdName} overlay={style.overlay > 0} logo={style.logoUrl} />;
        }
        if (s.type === "banner") {
          // Full-bleed photo: it doesn't take part in the alternating section backgrounds.
          const img = !!s.imageUrl;
          const phone = img ? s.mobileImageUrl : "";
          if (!img && !s.title.trim() && !s.subtitle.trim()) return null;
          if (img && !s.title.trim() && !s.subtitle.trim() && !s.buttonLabel?.trim() && !s.button2Label?.trim()) {
            // Photo with no text of its own: often a designed cover with names and date baked in,
            // so show the whole picture instead of cropping it to the window's shape.
            return (
              <section key={s.id} id={s.id} className="blk-banner blk-banner-img" data-h={s.height}>
                {phone ? <>
                  <img src={s.imageUrl} alt="" className="blk-banner-whole blk-desk" />
                  <img src={phone} alt="" className="blk-banner-whole blk-phone" />
                </> : <>
                  <img src={s.imageUrl} alt="" className="blk-banner-whole" />
                </>}
              </section>
            );
          }
          return (
            <section key={s.id} id={s.id} className={`blk-banner ${img ? "on-photo text-white" : ""}`} data-h={s.height} data-a={s.align}
              style={img ? undefined : { background: "var(--site-muted)" }}>
              {img && <>
                <img src={s.imageUrl} alt="" className={`parallax absolute inset-0 h-full w-full object-cover ${phone ? "blk-desk" : ""}`} />
                {phone && <img src={phone} alt="" className="blk-phone parallax absolute inset-0 h-full w-full object-cover" />}
                <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgb(0 0 0 / ${s.shade * .006}) 0%, rgb(0 0 0 / ${s.shade / 100}) 100%)` }} />
              </>}
              <div className="rv relative mx-auto max-w-4xl">
                {s.subtitle && <p className="eyebrow mb-5">{s.subtitle}</p>}
                {s.title && <h2 className="h-font blk-title whitespace-pre-line">{s.title}</h2>}
                {(s.buttonLabel || s.button2Label) && <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
                  <BlockButton label={s.buttonLabel} url={s.buttonUrl} color={s.buttonColor} fill={s.buttonFill} ghost={img} />
                  <BlockButton label={s.button2Label} url={s.button2Url} color={s.buttonColor} fill={s.buttonFill} ghost={img} />
                </div>}
              </div>
            </section>
          );
        }
        alt = !alt;
        if (s.type === "split") {
          return (
            <section key={s.id} id={s.id} className={`sec ${alt ? "sec-alt" : ""}`}>
              <div className="blk-split mx-auto max-w-6xl" data-side={s.side}>
                <div className="blk-photo rv">
                  {s.imageUrl ? <img src={s.imageUrl} alt="" /> : <div className="aspect-[4/5] w-full" style={{ background: "color-mix(in oklab, var(--site-fg) 8%, var(--site-muted))" }} />}
                </div>
                <div className="rv min-w-0">
                  {s.eyebrow && <p className="eyebrow mb-4">{s.eyebrow}</p>}
                  {s.title && <h2 className="h-font sec-title">{s.title}</h2>}
                  {s.body && <p className="mt-6 whitespace-pre-line text-lg leading-[1.8]">{s.body}</p>}
                  {s.buttonLabel && <div className="mt-8"><BlockButton label={s.buttonLabel} url={s.buttonUrl} color={s.buttonColor} fill={s.buttonFill} /></div>}
                </div>
              </div>
            </section>
          );
        }
        if (s.type === "quote") {
          if (!s.text.trim()) return null;
          return (
            <section key={s.id} id={s.id} className={`sec ${alt ? "sec-alt" : ""}`}>
              <figure className="rv mx-auto max-w-4xl text-center">
                <span className="h-font block text-[5rem] leading-[.5]" style={{ color: "var(--site-accent)" }} aria-hidden>&ldquo;</span>
                <blockquote className="h-font blk-quote mt-4 whitespace-pre-line">{s.text}</blockquote>
                {s.author && <figcaption className="eyebrow mt-8">{s.author}</figcaption>}
              </figure>
            </section>
          );
        }
        if (s.type === "photos") {
          const imgs = s.images.slice(0, 4);
          if (!imgs.length) return null;
          return (
            <section key={s.id} id={s.id} className={s.wide ? "" : `sec ${alt ? "sec-alt" : ""}`}>
              <div className={`grid ${s.wide ? "gap-1" : "mx-auto max-w-6xl gap-3 @3xl:gap-5"} ${PHOTO_COLS[imgs.length]}`}>
                {imgs.map((u, k) => <img key={u + k} src={u} alt="" loading="lazy" className={`rv-img w-full object-cover ${PHOTO_SHAPE[s.shape]} ${imgs.length === 3 && k === 2 ? "col-span-2 @3xl:col-span-1" : ""}`} />)}
              </div>
            </section>
          );
        }
        if (s.type === "cta") {
          if (!s.title.trim() && !s.text.trim() && !s.buttonLabel.trim()) return null;
          const tone = s.tone === "accent" ? { background: "var(--site-accent)", color: "var(--site-on-accent)" }
            : s.tone === "dark" ? { background: "var(--site-fg)", color: "var(--site-bg)" } : { background: "var(--site-muted)" };
          return (
            <section key={s.id} id={s.id} className="blk-cta px-6 py-[clamp(3.5rem,8cqw,6rem)] text-center" style={tone}>
              <div className="rv mx-auto max-w-3xl">
                {s.title && <h2 className="h-font text-[clamp(2rem,5.5cqw,3.6rem)] leading-tight">{s.title}</h2>}
                {s.text && <p className="mx-auto mt-4 max-w-xl whitespace-pre-line text-lg opacity-90">{s.text}</p>}
                {s.buttonLabel && <div className="mt-8"><BlockButton label={s.buttonLabel} url={s.buttonUrl} color={s.buttonColor} fill={s.buttonFill} ghost={s.tone !== "soft"} /></div>}
              </div>
            </section>
          );
        }
        if (s.type !== "countdown") n++;
        switch (s.type) {
          case "cards": {
            const items = s.items.filter((c) => c.title.trim() || c.text.trim() || c.imageUrl);
            if (!items.length) return null;
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title || undefined} alt={alt} wide={items.length > 2}>
                <div className={`grid gap-10 @3xl:gap-8 ${CARD_COLS[Math.min(items.length, 3)]}`}>
                  {items.map((c, k) => (
                    <div key={k} className={`flex flex-col ${rows ? "" : "text-center"}`}>
                      {c.imageUrl && <img src={c.imageUrl} alt="" loading="lazy" className="mb-6 aspect-[4/3] w-full object-cover" />}
                      {c.title && <h3 className="h-font text-2xl @3xl:text-3xl">{c.title}</h3>}
                      {c.text && <p className="mt-3 whitespace-pre-line leading-relaxed opacity-85">{c.text}</p>}
                      {c.buttonLabel && <div className="mt-6"><BlockButton label={c.buttonLabel} url={c.buttonUrl} color={c.buttonColor} fill={c.buttonFill} ghost /></div>}
                    </div>
                  ))}
                </div>
              </Section>
            );
          }
          case "video": {
            const src = videoEmbed(s.url);
            if (!src) return null;
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title || undefined} alt={alt} wide>
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <iframe src={src} title={s.title || "Video"} loading="lazy" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen className="absolute inset-0 h-full w-full border-0" />
                </div>
                {s.caption && <p className={`mt-5 text-lg opacity-80 ${rows ? "" : "text-center"}`}>{s.caption}</p>}
              </Section>
            );
          }
          case "story": {
            const items = s.items.filter((m) => m.title.trim() || m.text.trim() || m.date.trim());
            if (!items.length) return null;
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title || undefined} alt={alt}>
                <ol className="relative ml-2 border-l" style={{ borderColor: "color-mix(in oklab, var(--site-accent) 45%, transparent)" }}>
                  {items.map((m, k) => (
                    <li key={k} className="relative pb-14 pl-8 last:pb-0 @3xl:pl-12">
                      <span className="absolute -left-[7px] top-1.5 h-3 w-3 rounded-full" style={{ background: "var(--site-accent)" }} />
                      {m.date && <p className="eyebrow">{m.date}</p>}
                      {m.title && <h3 className="h-font mt-2 text-3xl @3xl:text-4xl">{m.title}</h3>}
                      {m.text && <p className="mt-3 whitespace-pre-line text-lg leading-relaxed opacity-90">{m.text}</p>}
                      {m.imageUrl && <img src={m.imageUrl} alt="" loading="lazy" className="mt-6 aspect-[3/2] w-full max-w-lg object-cover" />}
                    </li>
                  ))}
                </ol>
              </Section>
            );
          }
          case "countdown":
            return firstStart ? (
              <section key={s.id} id={s.id} className={`sec ${alt ? "sec-alt" : ""} ${t === "midnight" ? "relative overflow-hidden" : ""}`}>
                {t === "midnight" && <div className="stars absolute inset-0 opacity-40" />}
                <div className="rv relative mx-auto max-w-5xl">
                  <p className={`eyebrow mb-8 ${t === "minimal" ? "" : "text-center"}`}>{COUNTDOWN_LINE[t] ?? "Until we celebrate"}</p>
                  <Countdown target={firstStart} />
                </div>
              </section>
            ) : null;
          case "text":
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt}>
                <p className={`whitespace-pre-line text-lg leading-[1.85] @3xl:text-xl ${t === "editorial" ? "dropcap @3xl:columns-2 @3xl:gap-14" : t === "minimal" ? "" : "text-center"}`}>{s.body}</p>
              </Section>
            );
          case "schedule":
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt} wide={!rows}>
                <div className={rows ? "" : `grid gap-6 ${sessions.length > 1 ? "@3xl:grid-cols-2" : "mx-auto max-w-xl"}`}>
                  {sessions.map((x, k) => {
                    const start = x.starts_at ? new Date(x.starts_at) : null;
                    const time = start?.toLocaleTimeString(event.locale, { timeZone: event.timezone, hour: "numeric", minute: "2-digit" });
                    const day = start?.toLocaleDateString(event.locale, { timeZone: event.timezone, weekday: "long", month: "long", day: "numeric" });
                    return rows ? (
                      <div key={x.id} className="grid gap-3 border-t py-8 @3xl:grid-cols-[12rem_1fr_auto] @3xl:items-baseline @3xl:gap-10" style={{ borderColor: t === "minimal" ? "var(--site-fg)" : "var(--line)" }}>
                        <div className="h-font text-4xl tabular-nums tracking-tight" style={{ color: "var(--site-accent)" }}>{time ?? "TBA"}</div>
                        <div>
                          <h3 className="h-font text-3xl @3xl:text-4xl">{x.name}</h3>
                          {day && <p className="eyebrow mt-2">{day}</p>}
                          {x.venue_name && <p className="mt-4 text-lg">{x.venue_name}</p>}
                          {x.address && <p className="opacity-70">{x.address}</p>}
                          {x.dress_code && <p className="mt-4"><span className="eyebrow mr-2">Dress code</span>{x.dress_code}</p>}
                        </div>
                        {x.map_url && <a href={x.map_url} target="_blank" rel="noreferrer" className="btn btn-ghost self-start !px-5 !py-2.5">Map ↗</a>}
                      </div>
                    ) : (
                      <div key={x.id} className={`card text-center ${loneLast(k, sessions.length)}`}>
                        <p className="eyebrow">{day}</p>
                        <h3 className="h-font mt-4 text-3xl @3xl:text-4xl" style={t === "midnight" ? { color: "var(--site-accent)", letterSpacing: ".08em" } : undefined}>{x.name}</h3>
                        {time && <p className="h-font mt-3 text-2xl italic" style={{ color: t === "midnight" ? undefined : "var(--site-accent)" }}>{time}</p>}
                        {(x.venue_name || x.address) && <div className="mx-auto my-6 h-px w-12" style={{ background: "var(--site-accent)" }} />}
                        {x.venue_name && <p className="text-lg font-medium">{x.venue_name}</p>}
                        {x.address && <p className="mt-1 text-sm opacity-70">{x.address}</p>}
                        {x.dress_code && <p className="mt-5"><span className="eyebrow block">Dress code</span><span className="mt-1 block text-base">{x.dress_code}</span></p>}
                        {x.map_url && <a href={x.map_url} target="_blank" rel="noreferrer" className="mt-6 inline-block text-sm uppercase tracking-[.2em] underline" style={{ color: "var(--site-accent)" }}>Directions</a>}
                      </div>
                    );
                  })}
                </div>
              </Section>
            );
          case "gifts":
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt}>
                {s.text && <p className={`mb-10 whitespace-pre-line text-lg leading-relaxed ${rows ? "" : "text-center"}`}>{s.text}</p>}
                <div className={`flex flex-wrap gap-3 ${rows ? "" : "justify-center"}`}>
                  {s.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="btn btn-ghost">{l.label} ↗</a>)}
                </div>
              </Section>
            );
          case "travel": {
            const hotels = s.hotels.filter((h) => h.name.trim() || safeUrl(h.url));
            if (!hotels.length && !s.text.trim() && !s.gettingThere.trim()) return null;
            return (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt} wide={hotels.length > 1}>
                {s.text && <p className={`mb-10 whitespace-pre-line text-lg leading-relaxed ${rows ? "" : "text-center"}`}>{s.text}</p>}
                {hotels.length > 0 && (
                  <div className={`grid gap-6 ${hotels.length > 1 ? "@3xl:grid-cols-2" : "mx-auto max-w-xl"}`}>
                    {hotels.map((h, k) => {
                      const url = safeUrl(h.url);
                      return (
                        <div key={k} className={`card text-center ${loneLast(k, hotels.length)}`}>
                          {h.name && <h3 className="h-font text-3xl @3xl:text-4xl" style={t === "midnight" ? { color: "var(--site-accent)", letterSpacing: ".08em" } : undefined}>{h.name}</h3>}
                          {h.address && <p className="mt-3"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.address)}`} target="_blank" rel="noreferrer" className="text-sm opacity-70 underline decoration-[color-mix(in_oklab,currentColor_35%,transparent)]">{h.address}</a></p>}
                          {(h.code || h.deadline) && <div className="mx-auto my-6 h-px w-12" style={{ background: "var(--site-accent)" }} />}
                          {h.code && <p className="eyebrow">Group code</p>}
                          {h.code && <p className="h-font mt-2 text-2xl tracking-wide" style={{ color: t === "midnight" ? undefined : "var(--site-accent)" }}>{h.code}</p>}
                          {h.deadline && <p className="mt-3 text-sm opacity-80">Book by {h.deadline}</p>}
                          {h.note && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed opacity-80">{h.note}</p>}
                          {url && <div className="mt-8"><a href={url} target="_blank" rel="noreferrer" className="btn whitespace-nowrap">Book your room ↗</a></div>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {s.gettingThere && (
                  <div className={`mt-12 ${rows ? "" : "mx-auto max-w-2xl text-center"}`}>
                    <p className="eyebrow mb-3">Getting there</p>
                    <p className="whitespace-pre-line text-lg leading-relaxed">{s.gettingThere}</p>
                  </div>
                )}
              </Section>
            );
          }
          case "gallery":
            return s.images.length ? (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt} wide><Gallery images={s.images} template={t} /></Section>
            ) : null;
          case "faq":
            return s.items.length ? (
              <Section key={s.id} t={t} id={s.id} n={n} title={s.title} alt={alt}>
                <div className="border-t" style={{ borderColor: "var(--line)" }}>
                  {s.items.map((f, i) => <details key={i}><summary className="h-font">{f.q}</summary><RichText text={f.a} /></details>)}
                </div>
              </Section>
            ) : null;
          case "rsvp":
            return (
              <Section key={s.id} t={t} id="rsvp" n={n} title={s.title} alt={alt}>
                {s.text && <p className={`mb-10 text-lg ${rows ? "" : "text-center"}`}>{s.text}</p>}
                {rsvp ? (
                  <>
                    <RsvpForm slug={event.slug} data={rsvp} sessions={sessions.map((x) => ({ id: x.id, name: x.name }))} deadline={event.rsvpDeadline} open={event.active} />
                    {rsvp.texts && event.active && <TextUpdates slug={event.slug} token={rsvp.token} texts={rsvp.texts} />}
                    {pass && <EntryPass pass={pass} />}
                  </>
                ) : (
                  <div className="card text-center">
                    <p className="opacity-80">
                      {preview ? "Each household sees its personal RSVP form here, with everyone in their party."
                        : invalidToken ? "We couldn't find your invitation. Please check the link you received."
                          : "Use the personal link you received by email or WhatsApp to RSVP."}
                    </p>
                  </div>
                )}
              </Section>
            );
        }
      })}
      <footer className="px-6 py-16 text-center" style={{ borderTop: "1px solid var(--line)" }}>
        {style.logoUrl ? <img src={style.logoUrl} alt={names} className="logo mx-auto h-28 w-auto" /> : <div className="h-font text-3xl">{monogram(names)}</div>}
        {event.date && <p className="eyebrow mt-3">{fmtDate(event.date, event.locale, { month: "long", day: "numeric", year: "numeric" })}</p>}
        <p className="mt-8 text-[.7rem] uppercase tracking-[.25em] opacity-40">Made with Celebrate</p>
        <p className="mt-2 text-[.7rem] opacity-40"><Link href="/privacy" className="underline">Privacy</Link> · <Link href="/terms" className="underline">Terms</Link></p>
      </footer>
    </div>
  );
}

/** Plain text with "- " lines shown as a bulleted list. */
function RichText({ text }: { text: string }) {
  return (
    <div className="rich">
      {textBlocks(text).map((b, i) => (b.kind === "ul"
        ? <ul key={i}>{b.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
        : <p key={i} className="whitespace-pre-line">{b.text}</p>))}
    </div>
  );
}
