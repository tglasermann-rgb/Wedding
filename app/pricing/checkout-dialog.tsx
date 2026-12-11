"use client";

import { useEffect, useRef, useState } from "react";
import { CheckoutForm, type PlanOption } from "./checkout-form";

const EVENT = "celebrate:choose-plan";

/** A plan card's button: opens the checkout window with that plan picked. */
export function ChoosePlanButton({ planId, className, children }: { planId: string; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent(EVENT, { detail: planId }))}>
      {children}
    </button>
  );
}

/** Checkout in a window over the plans, so choosing a plan always shows the next step. */
export function CheckoutDialog(props: { plans: PlanOption[]; types: { value: string; label: string }[]; initialPlan?: string; host: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [plan, setPlan] = useState(props.initialPlan ?? props.plans[0]?.id ?? "");
  const [nonce, setNonce] = useState(0);

  const initial = props.initialPlan;
  const planIds = props.plans.map((p) => p.id).join(",");
  useEffect(() => {
    const open = (id: string) => {
      setPlan(id);
      setNonce((n) => n + 1);
      if (!ref.current?.open) ref.current?.showModal();
    };
    const onChoose = (e: Event) => open((e as CustomEvent<string>).detail);
    window.addEventListener(EVENT, onChoose);
    // A link from elsewhere (…/pricing?plan=complete) opens straight into checkout.
    if (initial && planIds.split(",").includes(initial)) open(initial);
    return () => window.removeEventListener(EVENT, onChoose);
  }, [initial, planIds]);

  const close = () => ref.current?.close();

  return (
    <dialog ref={ref} onClick={(e) => { if (e.target === ref.current) close(); }}
      className="m-auto w-[calc(100vw_-_1.5rem)] max-w-[40rem] max-h-[calc(100dvh_-_1.5rem)] overflow-y-auto overflow-x-hidden rounded-[2rem] bg-transparent p-0 backdrop:bg-aubergine/50 backdrop:backdrop-blur-sm">
      <div className="relative">
        <button type="button" onClick={close} aria-label="Close"
          className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-stone-100 text-lg text-stone-600 hover:bg-stone-200">×</button>
        <CheckoutForm key={nonce} {...props} initialPlan={plan} />
      </div>
    </dialog>
  );
}
