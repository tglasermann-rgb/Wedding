"use client";
import { useEffect, useRef, useState } from "react";

/** Fired by the RSVP form once the server has saved the answer. */
export const RSVP_SAVED_EVENT = "celebrate:rsvp-saved";
export type RsvpOutcome = "yes" | "maybe" | "no";

/** What the household answered overall: someone coming wins over "maybe", which wins over "no". */
export function rsvpOutcome(statuses: string[]): RsvpOutcome {
  return statuses.includes("yes") ? "yes" : statuses.includes("maybe") ? "maybe" : "no";
}

const COPY: Record<RsvpOutcome, { title: string; text: string }> = {
  yes: { title: "Thank you, your RSVP is saved", text: "We can't wait to celebrate with you." },
  maybe: { title: "Thank you, your RSVP is saved", text: "Let us know for sure as soon as you can." },
  no: { title: "Thank you for letting us know", text: "Your RSVP is saved. You'll be missed!" },
};

/**
 * Banner at the very top of the event website, shown right after a guest sends their RSVP.
 * The form sits near the bottom of the page, so the page scrolls back up to it and the
 * guest lands on the rest of the website instead of guessing they have to scroll up.
 */
export function RsvpSaved({ deadline }: { deadline: string | null }) {
  const [outcome, setOutcome] = useState<RsvpOutcome | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const on = (e: Event) => setOutcome((e as CustomEvent<RsvpOutcome>).detail);
    window.addEventListener(RSVP_SAVED_EVENT, on);
    return () => window.removeEventListener(RSVP_SAVED_EVENT, on);
  }, []);

  useEffect(() => {
    if (!outcome) return;
    // "See the details" goes to the first block after the cover (hero or picture banner).
    const blocks = [...(ref.current?.closest(".site")?.querySelectorAll<HTMLElement>(":scope > header, :scope > section") ?? [])];
    let i = 0;
    while (i < blocks.length && (blocks[i].tagName === "HEADER" || blocks[i].classList.contains("blk-banner"))) i++;
    setDetailsId(blocks.slice(i).find((b) => b.id && b.id !== "rsvp")?.id ?? null);
    // Move focus off the Send button first: some phone browsers (Safari on iPhone) scroll back to the
    // focused element, or stop a smooth scroll, when focus moves or the page re-renders.
    ref.current?.focus({ preventScroll: true });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const toTop = () => { window.scrollTo(0, 0); document.scrollingElement?.scrollTo?.(0, 0); };
    const frame = requestAnimationFrame(() => {
      if (reduce) toTop();
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
    // Whatever interrupted the smooth scroll (the page refreshing with the saved answers, a browser
    // that ignores smooth scrolling), make sure the guest ends up at the top.
    const checks = [700, 1500].map((ms) => window.setTimeout(() => { if (window.scrollY > 4) toTop(); }, ms));
    return () => { cancelAnimationFrame(frame); checks.forEach(clearTimeout); };
  }, [outcome]);

  if (!outcome) return <div ref={ref} hidden />;
  const c = COPY[outcome];
  return (
    <div ref={ref} tabIndex={-1} role="status" className="rsvp-saved outline-none">
      <div className="mx-auto max-w-2xl px-6 py-10 text-center @3xl:py-12">
        <div className="rsvp-saved-check mx-auto mb-4" aria-hidden>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </div>
        <h2 className="h-font text-3xl leading-tight @3xl:text-4xl">{c.title}</h2>
        <p className="mt-3 opacity-80">{c.text}</p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {detailsId && <a href={`#${detailsId}`} className="btn">See the details</a>}
          <a href="#rsvp" className="btn btn-ghost">Change my RSVP</a>
        </div>
        {deadline && <p className="mt-4 text-xs opacity-60">You can change it until {new Date(deadline + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })}.</p>}
      </div>
    </div>
  );
}
