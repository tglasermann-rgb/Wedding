"use client";

import { useEffect, useState } from "react";
import { Mark } from "@/components/brand/logo";
import { Confetti } from "./confetti";

const OCCASIONS = ["wedding", "bar mitzvah", "quinceañera", "bat mitzvah", "brit milah", "50th birthday", "anniversary"];

export function RotatingOccasion() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % OCCASIONS.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span key={i} className="word-in inline-block text-marigold-dark">{OCCASIONS[i]}</span>
      <svg aria-hidden viewBox="0 0 200 12" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full text-marigold">
        <path d="M2 8 C 50 2, 150 2, 198 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
      </svg>
    </span>
  );
}

type Answer = "yes" | "no" | "maybe" | null;

/** The hero phone: a guest's RSVP page you can actually answer. */
export function HeroPhone() {
  const [answer, setAnswer] = useState<Answer>(null);
  const [burst, setBurst] = useState(0);
  const attending = 112 + (answer === "yes" ? 2 : 0);
  const pending = 18 - (answer ? 1 : 0);

  function pick(a: Exclude<Answer, null>) {
    setAnswer(a);
    if (a === "yes") setBurst((b) => b + 1);
  }

  return (
    <div className="relative mx-auto w-full max-w-[340px]">
      {/* glow */}
      <div aria-hidden className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(242,158,56,.35),transparent)] blur-2xl" />

      <div className="relative rounded-[46px] bg-aubergine p-3 shadow-[0_40px_80px_-30px_rgba(46,31,58,.6)]">
        <div className="relative overflow-hidden rounded-[36px] bg-[#fbf8f3]">
          <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-aubergine" />
          {/* site hero */}
          <div className="relative h-44 bg-[linear-gradient(160deg,#f4d6cf,#fbf8f3_70%)] px-6 pt-12 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#a67c52]">We&rsquo;re getting married</p>
            <p className="mt-2 font-serif text-4xl font-medium text-[#3b3530]">Anna &amp; David</p>
            <p className="mt-1 text-xs text-stone-500">March 13, 2027 · Hacienda Los Olivos</p>
            <div className="mt-3 flex justify-center gap-2 text-[#3b3530]">
              {[["94", "days"], ["06", "hrs"], ["21", "min"]].map(([n, l]) => (
                <span key={l} className="rounded-lg bg-white/70 px-2 py-1 text-center leading-none">
                  <span className="block font-serif text-lg tabular-nums">{n}</span>
                  <span className="text-[9px] uppercase tracking-wider text-stone-500">{l}</span>
                </span>
              ))}
            </div>
          </div>
          {/* rsvp */}
          <div className="px-5 pb-6 pt-5">
            {answer === null ? (
              <>
                <p className="text-sm font-semibold text-[#3b3530]">Will you join us, Martha &amp; Leo?</p>
                <p className="mt-0.5 text-xs text-stone-500">Ceremony & reception · 2 seats saved for you</p>
                <div className="mt-4 grid grid-cols-3 gap-2 text-sm font-semibold">
                  <button onClick={() => pick("yes")} className="rounded-full bg-aubergine py-2.5 text-linen transition hover:scale-105 active:scale-95">Yes!</button>
                  <button onClick={() => pick("maybe")} className="rounded-full py-2.5 ring-1 ring-stone-300 transition hover:bg-white active:scale-95">Maybe</button>
                  <button onClick={() => pick("no")} className="rounded-full py-2.5 ring-1 ring-stone-300 transition hover:bg-white active:scale-95">Can&rsquo;t</button>
                </div>
                <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-medium text-marigold-dark">
                  <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-marigold opacity-70" /><span className="relative inline-flex size-2 rounded-full bg-marigold" /></span>
                  Go on, tap one
                </p>
              </>
            ) : (
              <div className="slide-up text-center">
                <p className="font-serif text-2xl text-[#3b3530]">
                  {answer === "yes" ? "Yay! See you there." : answer === "maybe" ? "We'll check back soon." : "We'll miss you!"}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  {answer === "yes" ? "Next: pick your meals and song requests." : "You can change your answer any time."}
                </p>
                <button onClick={() => setAnswer(null)} className="mt-4 text-xs font-semibold text-aubergine underline underline-offset-4">Change answer</button>
              </div>
            )}
          </div>
          {burst > 0 && <Confetti key={burst} />}
        </div>
      </div>

      {/* floating: host dashboard */}
      <div className="float-y absolute -bottom-10 -left-4 sm:-left-16 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-xl ring-1 ring-stone-200 sm:-left-20">
        <Mark size={34} animate />
        <div className="text-sm leading-tight">
          <p key={attending} className="pop-in font-semibold tabular-nums">{attending} attending</p>
          <p className="text-stone-500 tabular-nums">{pending} still to reply</p>
        </div>
      </div>

      {/* floating: whatsapp */}
      <div className="float-y-slow absolute -right-4 -top-12 hidden max-w-[190px] rounded-2xl rounded-tr-sm bg-[#dcf8c6] px-3 py-2 text-xs text-stone-800 shadow-xl sm:-right-24 sm:block">
        <p className="font-semibold text-[#128c7e]">WhatsApp</p>
        <p className="mt-0.5">Martha, you&rsquo;re invited to Anna &amp; David&rsquo;s wedding 💌</p>
        <p className="mt-1 text-right text-[10px] text-[#34b7f1]">✓✓ Read</p>
      </div>

      {answer && (
        <div key={answer} className="pop-in absolute -bottom-6 -right-2 sm:-right-12 rounded-full bg-marigold px-4 py-2 text-xs font-bold text-aubergine shadow-lg sm:-right-10">
          {answer === "yes" ? "🎉 Martha +1 said yes" : answer === "maybe" ? "🤔 Martha said maybe" : "💌 Martha sent her love"}
        </div>
      )}
    </div>
  );
}
