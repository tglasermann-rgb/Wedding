import type { SupabaseClient } from "@supabase/supabase-js";
import { Card } from "@/components/ui";
import { isPlanId, PLANS } from "@/lib/billing/plans";
import { openBillingPortal } from "./actions";

const STATUS: Record<string, string> = {
  active: "Active", trialing: "Trial", past_due: "Payment failed, Stripe is retrying", unpaid: "Unpaid",
  canceled: "Canceled", incomplete: "Waiting for payment", incomplete_expired: "Expired", paused: "Paused",
};

/** Plan, status and renewal for events bought online. Events set up by our team have no billing row and show nothing. */
export async function BillingCard({ supabase, eventId, isOwner }: { supabase: SupabaseClient; eventId: string; isOwner: boolean }) {
  const { data: bill } = await supabase.from("event_billing").select("plan, status, cancel_at_period_end, current_period_end").eq("event_id", eventId).maybeSingle();
  if (!bill) return null;
  const plan = isPlanId(bill.plan) ? PLANS[bill.plan] : null;
  const date = bill.current_period_end ? new Date(bill.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;
  const ok = ["active", "trialing"].includes(bill.status);
  return (
    <Card title="Plan & billing">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg font-semibold">{plan?.name ?? bill.plan}</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{STATUS[bill.status] ?? bill.status}</span>
      </div>
      {plan && <p className="mt-1 text-sm text-stone-600">Up to {plan.limits.max_guests} guests · {plan.limits.max_messages.toLocaleString("en-US")} messages</p>}
      {date && <p className="mt-1 text-sm text-stone-600">{bill.cancel_at_period_end ? `Ends on ${date}` : bill.status === "canceled" ? `Ended on ${date}` : `Renews on ${date}`}</p>}
      {bill.status === "canceled" && <p className="mt-2 text-sm text-stone-600">Your website is still up. Subscribe again to reopen RSVPs and sending.</p>}
      {isOwner ? (
        <form action={openBillingPortal.bind(null, eventId)} className="mt-4">
          <button className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium hover:bg-stone-50">Manage billing</button>
          <p className="mt-2 text-xs text-stone-500">Update your card, download invoices, change plan or cancel.</p>
        </form>
      ) : (
        <p className="mt-3 text-xs text-stone-500">Only the event’s owner can change billing.</p>
      )}
    </Card>
  );
}
