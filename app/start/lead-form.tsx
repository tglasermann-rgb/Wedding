"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Confetti } from "@/components/home/confetti";
import { submitLead, type LeadState } from "./actions";

const input =
  "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-marigold focus:ring-2 focus:ring-marigold/30";

const EMOJI: Record<string, string> = { wedding: "💍", bar_mitzvah: "📜", bat_mitzvah: "✨", brit_milah: "👶", quinceanera: "👑", generic: "🎉" };

export function LeadForm({ types, source, initialType }: { types: { value: string; label: string }[]; source: string | null; initialType: string | null }) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, null);
  const [type, setType] = useState(initialType && types.some((t) => t.value === initialType) ? initialType : "");

  if (state?.ok) {
    return (
      <div className="relative overflow-hidden rounded-[2rem] bg-aubergine px-8 py-16 text-center text-linen shadow-2xl shadow-aubergine/25">
        <Confetti count={36} />
        <p className="text-5xl">🎉</p>
        <h2 className="mt-5 font-display text-3xl font-bold">Thank you{state.name ? `, ${state.name}` : ""}!</h2>
        <p className="mx-auto mt-3 max-w-sm text-linen/75">We got your request and we’ll be in touch within one business day. Keep an eye on your inbox.</p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-marigold px-7 py-3 font-semibold text-aubergine transition hover:-translate-y-0.5">Back to the homepage</Link>
      </div>
    );
  }

  return (
    <form action={action} className="relative rounded-[2rem] border border-stone-200/70 bg-white/70 p-6 shadow-xl shadow-aubergine/5 backdrop-blur sm:p-9">
      <input type="hidden" name="source" value={source ?? ""} />
      <input type="hidden" name="event_type" value={type} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-aubergine">What are you celebrating?</legend>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {types.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={type === t.value}
              onClick={() => setType(type === t.value ? "" : t.value)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition active:scale-[.98] ${
                type === t.value ? "border-aubergine bg-aubergine text-linen shadow-md" : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
              }`}
            >
              <span className="text-lg">{EMOJI[t.value] ?? "🎉"}</span>
              {t.value === "generic" ? "Something else" : t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-aubergine">Your name</span>
          <input name="name" required maxLength={120} autoComplete="name" placeholder="Sofia Ruiz" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">Email</span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">WhatsApp / phone <span className="font-normal text-stone-400">(optional)</span></span>
          <input name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder="+1 305 555 0100" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">Date <span className="font-normal text-stone-400">(if you know it)</span></span>
          <input name="event_date" type="date" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">Guests, roughly</span>
          <input name="guest_count" inputMode="numeric" maxLength={6} placeholder="150" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-aubergine">Anything else? <span className="font-normal text-stone-400">(optional)</span></span>
          <textarea name="message" rows={4} maxLength={4000} placeholder="Two events (ceremony and party), mostly guests from abroad, invitations in English and Spanish…" className={`mt-1.5 resize-y ${input}`} />
        </label>
      </div>

      {state?.error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.error}</p>}

      <button
        disabled={pending}
        className="mt-7 w-full rounded-2xl bg-aubergine py-4 text-lg font-semibold text-linen shadow-lg shadow-aubergine/20 transition hover:-translate-y-0.5 active:scale-[.99] disabled:translate-y-0 disabled:opacity-70"
      >
        {pending ? "Sending…" : "Send my request"}
      </button>
      <p className="mt-3 text-center text-xs text-stone-500">
        No payment needed. We only use your details to reply to you. See our <Link href="/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}
