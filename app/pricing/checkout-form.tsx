"use client";

import { useActionState, useEffect, useState } from "react";
import { slugify } from "@/lib/billing/plans";
import { startCheckout, type CheckoutState } from "./actions";

const input =
  "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-base text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-marigold focus:ring-2 focus:ring-marigold/30";

const EMOJI: Record<string, string> = { wedding: "💍", bar_mitzvah: "📜", bat_mitzvah: "✨", brit_milah: "👶", quinceanera: "👑", generic: "🎉" };

export interface PlanOption { id: string; name: string; price: string }

export function CheckoutForm({ plans, types, initialPlan, host }: { plans: PlanOption[]; types: { value: string; label: string }[]; initialPlan: string; host: string }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(startCheckout, null);
  const [plan, setPlan] = useState(plans.some((p) => p.id === initialPlan) ? initialPlan : plans[0]?.id ?? "");
  // The plan cards link to ?plan=…; follow them without losing what was typed.
  const planIds = plans.map((p) => p.id).join(",");
  useEffect(() => {
    if (!planIds.split(",").includes(initialPlan)) return;
    setPlan(initialPlan);
    // Bring the form into view when a plan card was clicked (the link keeps the page from jumping to the top).
    if (window.location.hash === "#checkout") {
      const form = document.getElementById("checkout");
      form?.scrollIntoView({ behavior: "smooth", block: "start" });
      form?.querySelector<HTMLInputElement>("input[name=hosts]")?.focus({ preventScroll: true });
    }
  }, [initialPlan, planIds]);
  const [type, setType] = useState("wedding");
  const [hosts, setHosts] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(hosts);
  const chosen = plans.find((p) => p.id === plan);

  return (
    <form id="checkout" action={action} className="scroll-mt-8 rounded-[2rem] border border-stone-200/70 bg-white/80 p-6 shadow-xl shadow-aubergine/5 backdrop-blur sm:p-9">
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="type" value={type} />
      <h2 className="font-display text-2xl font-bold text-aubergine">Set up your celebration</h2>
      <p className="mt-1 text-sm text-stone-600">You’ll pay on Stripe’s secure page. Your dashboard is ready the moment it goes through.</p>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-aubergine">Plan</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {plans.map((p) => (
            <button key={p.id} type="button" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}
              className={`rounded-xl border px-3 py-2.5 text-left text-sm transition active:scale-[.98] ${plan === p.id ? "border-aubergine bg-aubergine text-linen shadow-md" : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"}`}>
              <span className="block font-semibold">{p.name}</span>
              <span className={plan === p.id ? "text-linen/75" : "text-stone-500"}>{p.price}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-semibold text-aubergine">What are you celebrating?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {types.map((t) => (
            <button key={t.value} type="button" aria-pressed={type === t.value} onClick={() => setType(t.value)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition active:scale-[.98] ${type === t.value ? "border-aubergine bg-aubergine text-linen shadow-md" : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"}`}>
              <span className="text-lg">{EMOJI[t.value] ?? "🎉"}</span>
              {t.value === "generic" ? "Something else" : t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-aubergine">Who’s celebrating?</span>
          <input name="hosts" required maxLength={80} value={hosts} onChange={(e) => setHosts(e.target.value)} placeholder="Niki & Tom" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-semibold text-aubergine">Your web address</span>
          <div className={`mt-1.5 flex items-center overflow-hidden !p-0 ${input} ${state?.field === "slug" ? "!border-rose-400" : ""}`}>
            <span className="select-none pl-4 text-stone-400">{host}/</span>
            <input name="slug" required maxLength={62} value={shownSlug} placeholder="niki-tom"
              onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")); }}
              className="min-w-0 flex-1 bg-transparent py-3 pr-4 outline-none" />
          </div>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">Email</span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" placeholder="you@example.com" className={`mt-1.5 ${input}`} />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-aubergine">Event date <span className="font-normal text-stone-400">(your plan ends a week after)</span></span>
          <input name="event_date" type="date" className={`mt-1.5 ${input}`} />
        </label>
      </div>

      {state?.error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{state.error}</p>}

      <button type="submit" disabled={pending || !plan}
        className="mt-7 w-full rounded-full bg-aubergine px-7 py-4 font-semibold text-linen shadow-lg shadow-aubergine/20 transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60">
        {pending ? "Opening secure checkout…" : `Continue to payment${chosen ? ` · ${chosen.price}` : ""}`}
      </button>
      <p className="mt-3 text-center text-xs text-stone-500">Monthly. Ends on its own a week after your event date, or cancel anytime.</p>
    </form>
  );
}
