import { requireEvent } from "@/lib/auth";
import type { BudgetRow, PaymentRow, VendorRow } from "@/lib/budget";
import { nowIn } from "@/lib/planner";
import { safeTimeZone } from "@/lib/timezone";
import { BudgetBoard } from "./board";

export default async function BudgetPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, canEdit, event } = await requireEvent(eventId, { area: "budget" });
  const [{ data: budget }, { data: vendors }, { data: payments }] = await Promise.all([
    supabase.from("event_budgets").select("event_id,total,currency").eq("event_id", eventId).maybeSingle(),
    supabase.from("vendors").select("*").eq("event_id", eventId).order("created_at"),
    supabase.from("vendor_payments").select("*").eq("event_id", eventId).order("due_date", { nullsFirst: false }).order("created_at"),
  ]);
  return (
    <BudgetBoard eventId={eventId} canEdit={canEdit} today={nowIn(safeTimeZone(event.timezone)).day}
      budget={(budget as BudgetRow | null) ?? null} vendors={(vendors ?? []) as VendorRow[]} payments={(payments ?? []) as PaymentRow[]} />
  );
}
