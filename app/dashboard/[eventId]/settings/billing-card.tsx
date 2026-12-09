import type { SupabaseClient } from "@supabase/supabase-js";
import { Card } from "@/components/ui";
import { DAYS_AFTER_EVENT, isPlanId, PLANS } from "@/lib/billing/plans";
import { openBillingPortal } from "./actions";

const STATUS: Record<string, string> = {
  active: "Active", trialing: "Trial", past_due: "Payment failed, Stripe is retrying", unpaid: "Unpaid",
  canceled: "Canceled", incomplete: "Waiting for payment", incomplete_expired: "Expired", paused: "Paused",
};

/** Plan, status and renewal for events bought online. Events set up by our team have no billing row and show nothing. */
export async function BillingCard({ supabase, eventId, isOwner, hasDate }: { supabase: SupabaseClient; eventId: string; isOwner: boolean; hasDate: boolean }) {
  const { data: bill } = await supabase.from("event_billing").select("plan, status, cancel_at_period_end, current_period_end, cancel_at").eq("event_id", eventId).maybeSingle();
  if (!bill) return null;
  const plan = isPlanId(bill.plan) ? PLANS[bill.plan] : null;
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : null);
  const date = fmt(bill.current_period_end);
  const ends = fmt(bill.cancel_at) ?? (bill.cancel_at_period_end ? date : null);
  const ok = ["active", "trialing"].includes(bill.status);
  return (
    <Card title="Plan & billing">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg font-semibold">{plan?.name ?? bill.plan}</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{STATUS[bill.status] ?? bill.status}</span>
      </div>
      {plan && <p className="mt-1 text-sm text-stone-600">Up to {plan.limits.max_guests} guests · {plan.limits.max_messages.toLocaleString("en-US")} messages</p>}
      {bill.status === "canceled" ? (
        date && <p className="mt-1 text-sm text-stone-600">Ended on {date}</p>
      ) : ends ? (
        <p className="mt-1 text-sm text-stone-600">
          Ends on its own on <b>{ends}</b>{hasDate ? `, ${DAYS_AFTER_EVENT} days after your event` : ""}.
          {date && date !== ends && <> Next charge on {date}.</>}
        </p>
      ) : (
        <>
          {date && <p className="mt-1 text-sm text-stone-600">Renews on {date}</p>}
          {!hasDate && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Add your event date below and your plan will end on its own {DAYS_AFTER_EVENT} days after it.</p>}
        </>
      )}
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
