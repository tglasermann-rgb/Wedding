/**
 * Budget & vendors: pure helpers for totals, upcoming payments and money formatting.
 * "Booked" is what hired vendors cost in total, "paid" what has gone out, "to pay" what booked
 * vendors still need, and "estimated" adds the vendors still being considered.
 */
export type VendorStatus = "considering" | "booked" | "cancelled";

export interface BudgetRow { event_id: string; total: number | null; currency: string }
export interface VendorRow {
  id: string; event_id: string; category: string; name: string; status: VendorStatus; cost: number | null;
  contact_name: string | null; email: string | null; phone: string | null; website: string | null; notes: string | null; created_at: string;
}
export interface PaymentRow {
  id: string; event_id: string; vendor_id: string; label: string; amount: number; due_date: string | null; paid_on: string | null; created_at: string;
}

/** Usual categories, in planning order, with a typical share of a wedding budget (percent). */
export const CATEGORIES: { name: string; share: number }[] = [
  { name: "Venue", share: 25 }, { name: "Catering", share: 25 }, { name: "Photography", share: 10 }, { name: "Video", share: 5 },
  { name: "Music & DJ", share: 6 }, { name: "Flowers & decor", share: 8 }, { name: "Attire", share: 5 }, { name: "Hair & makeup", share: 2 },
  { name: "Cake & desserts", share: 2 }, { name: "Rentals", share: 3 }, { name: "Invitations & stationery", share: 2 },
  { name: "Transportation", share: 2 }, { name: "Officiant", share: 1 }, { name: "Planner", share: 4 }, { name: "Rings", share: 0 },
  { name: "Favors & gifts", share: 1 }, { name: "Other", share: 0 },
];

export const CURRENCIES = ["USD", "MXN", "EUR", "GBP", "CAD", "AUD", "COP", "ARS", "CLP", "PEN", "BRL", "GTQ", "CRC", "DOP", "ILS"] as const;

export const STATUS_LABEL: Record<VendorStatus, string> = { considering: "Considering", booked: "Booked", cancelled: "Cancelled" };

const num = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? 0 : Number(v) || 0);
const cents = (n: number) => Math.round(n * 100) / 100;

/** "$12,500" or "$12,500.50"; falls back to the bare number for an unknown currency. */
export function money(amount: number | null | undefined, currency = "USD") {
  const n = num(amount);
  const whole = Number.isInteger(cents(n));
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(n);
  } catch {
    return n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
}

export const paidFor = (vendorId: string, payments: PaymentRow[]) =>
  cents(payments.filter((p) => p.vendor_id === vendorId && p.paid_on).reduce((a, p) => a + num(p.amount), 0));

export interface BudgetTotals {
  budget: number | null;
  booked: number;
  paid: number;
  toPay: number;
  estimated: number;
  /** Budget minus what is booked; negative when over budget. */
  left: number | null;
  over: boolean;
}

export function budgetTotals(budget: number | null, vendors: VendorRow[], payments: PaymentRow[]): BudgetTotals {
  const booked = vendors.filter((v) => v.status === "booked");
  const bookedSum = cents(booked.reduce((a, v) => a + num(v.cost), 0));
  const paid = cents(payments.filter((p) => p.paid_on).reduce((a, p) => a + num(p.amount), 0));
  const toPay = cents(booked.reduce((a, v) => a + Math.max(0, num(v.cost) - paidFor(v.id, payments)), 0));
  const estimated = cents(bookedSum + vendors.filter((v) => v.status === "considering").reduce((a, v) => a + num(v.cost), 0));
  const b = budget === null || budget === undefined ? null : num(budget);
  return { budget: b, booked: bookedSum, paid, toPay, estimated, left: b === null ? null : cents(b - bookedSum), over: b !== null && bookedSum > b };
}

/** Per category: booked and estimated amounts, in the usual planning order, then any custom ones. */
export function byCategory(vendors: VendorRow[]) {
  const order = new Map(CATEGORIES.map((c, i) => [c.name, i]));
  const map = new Map<string, { category: string; booked: number; estimated: number; vendors: VendorRow[] }>();
  for (const v of vendors) {
    const c = map.get(v.category) ?? { category: v.category, booked: 0, estimated: 0, vendors: [] };
    c.vendors.push(v);
    if (v.status === "booked") { c.booked = cents(c.booked + num(v.cost)); c.estimated = cents(c.estimated + num(v.cost)); }
    if (v.status === "considering") c.estimated = cents(c.estimated + num(v.cost));
    map.set(v.category, c);
  }
  return [...map.values()].sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || a.category.localeCompare(b.category));
}

export interface UpcomingPayment extends PaymentRow { vendor: string; overdue: boolean; days: number | null }

/** Unpaid payments of vendors that aren't cancelled: dated ones first by due date, then undated. */
export function upcomingPayments(vendors: VendorRow[], payments: PaymentRow[], today: string): UpcomingPayment[] {
  const byId = new Map(vendors.map((v) => [v.id, v]));
  return payments
    .filter((p) => !p.paid_on && byId.get(p.vendor_id) && byId.get(p.vendor_id)!.status !== "cancelled")
    .map((p) => ({
      ...p, vendor: byId.get(p.vendor_id)!.name,
      overdue: !!p.due_date && p.due_date < today,
      days: p.due_date ? Math.round((Date.parse(p.due_date + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 86400000) : null,
    }))
    .sort((a, b) => (a.due_date ?? "9999") < (b.due_date ?? "9999") ? -1 : (a.due_date ?? "9999") > (b.due_date ?? "9999") ? 1 : a.created_at < b.created_at ? -1 : 1);
}

/** One row per vendor for a spreadsheet. */
export function budgetCsvRows(vendors: VendorRow[], payments: PaymentRow[]) {
  return vendors.map((v) => {
    const paid = paidFor(v.id, payments);
    const next = payments.filter((p) => p.vendor_id === v.id && !p.paid_on && p.due_date).sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1))[0];
    return {
      category: v.category, vendor: v.name, status: STATUS_LABEL[v.status], cost: v.cost ?? "", paid,
      balance: v.status === "booked" ? Math.max(0, cents(num(v.cost) - paid)) : "",
      next_payment: next ? `${next.amount} on ${next.due_date}` : "",
      contact: v.contact_name ?? "", email: v.email ?? "", phone: v.phone ?? "", website: v.website ?? "", notes: v.notes ?? "",
    };
  });
}
