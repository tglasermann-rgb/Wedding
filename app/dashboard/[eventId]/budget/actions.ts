"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";

const done = (id: string) => { revalidatePath(`/dashboard/${id}/budget`); revalidatePath(`/dashboard/${id}`); };
const amount = z.number().min(0).max(1e10).transform((n) => Math.round(n * 100) / 100);
const text = (max: number) => z.string().trim().max(max).transform((s) => s || null).nullable();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();

export async function saveBudget(eventId: string, input: { total: number | null; currency: string }) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const data = z.object({ total: amount.nullable(), currency: z.string().regex(/^[A-Z]{3}$/) }).parse(input);
  const { error } = await supabase.from("event_budgets").upsert({ event_id: eventId, ...data, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  done(eventId);
}

const vendor = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  status: z.enum(["considering", "booked", "cancelled"]),
  cost: amount.nullable(),
  contact_name: text(120),
  email: text(200),
  phone: text(60),
  website: text(300),
  notes: text(4000),
});
export type VendorInput = z.input<typeof vendor>;

export async function saveVendor(eventId: string, id: string | null, input: VendorInput) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const data = vendor.parse(input);
  const { error } = id
    ? await supabase.from("vendors").update(data).eq("id", id).eq("event_id", eventId)
    : await supabase.from("vendors").insert({ ...data, event_id: eventId });
  if (error) throw new Error(error.message);
  done(eventId);
}

export async function deleteVendor(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const { error } = await supabase.from("vendors").delete().eq("id", id).eq("event_id", eventId);
  if (error) throw new Error(error.message);
  done(eventId);
}

const payment = z.object({ label: z.string().trim().min(1).max(80), amount, due_date: day, paid_on: day });
export type PaymentInput = z.input<typeof payment>;

export async function savePayment(eventId: string, vendorId: string, id: string | null, input: PaymentInput) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const data = payment.parse(input);
  const { error } = id
    ? await supabase.from("vendor_payments").update(data).eq("id", id).eq("event_id", eventId)
    : await supabase.from("vendor_payments").insert({ ...data, vendor_id: vendorId, event_id: eventId });
  if (error) throw new Error(error.message);
  done(eventId);
}

export async function setPaid(eventId: string, id: string, paidOn: string | null) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const { error } = await supabase.from("vendor_payments").update({ paid_on: day.parse(paidOn) }).eq("id", id).eq("event_id", eventId);
  if (error) throw new Error(error.message);
  done(eventId);
}

export async function deletePayment(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "budget" });
  const { error } = await supabase.from("vendor_payments").delete().eq("id", id).eq("event_id", eventId);
  if (error) throw new Error(error.message);
  done(eventId);
}
