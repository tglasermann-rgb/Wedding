import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";
import { formatMonthly, PLAN_IDS, type PlanId } from "./plans";

let client: Stripe | null = null;

/** The Stripe client, or null when billing isn't configured. */
export function stripe(): Stripe | null {
  const cfg = env.stripe();
  if (!cfg) return null;
  client ??= new Stripe(cfg.secretKey, { appInfo: { name: "Celebrate" } });
  return client;
}

export interface PlanPrice { priceId: string; label: string; currency: string }

/** Current monthly price of each configured plan, read from Stripe. Plans without a valid price are left out. */
export async function planPrices(): Promise<Partial<Record<PlanId, PlanPrice>>> {
  const s = stripe();
  const ids = env.stripe()?.prices;
  if (!s || !ids) return {};
  const out: Partial<Record<PlanId, PlanPrice>> = {};
  await Promise.all(PLAN_IDS.map(async (id) => {
    const priceId = ids[id];
    if (!priceId) return;
    try {
      const p = await s.prices.retrieve(priceId);
      const label = formatMonthly(p.unit_amount, p.currency);
      if (p.active && p.recurring?.interval === "month" && label) out[id] = { priceId, label, currency: p.currency };
      else console.error(`Stripe price for ${id} must be an active monthly price`);
    } catch (e) {
      console.error(`Stripe price for ${id} could not be read`, (e as Error).message);
    }
  }));
  return out;
}
