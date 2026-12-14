import { describe, expect, it } from "vitest";
import { budgetCsvRows, budgetTotals, byCategory, money, upcomingPayments, type PaymentRow, type VendorRow } from "@/lib/budget";

const v = (id: string, o: Partial<VendorRow>): VendorRow => ({
  id, event_id: "e", category: "Other", name: id, status: "booked", cost: null, contact_name: null, email: null, phone: null,
  website: null, notes: null, created_at: "2026-01-01", ...o,
});
const p = (id: string, vendor_id: string, amount: number, o: Partial<PaymentRow> = {}): PaymentRow => ({
  id, event_id: "e", vendor_id, label: "Payment", amount, due_date: null, paid_on: null, created_at: "2026-01-01", ...o,
});

const vendors = [
  v("Hacienda", { category: "Venue", cost: 12000 }),
  v("Foto Luz", { category: "Photography", cost: 3000 }),
  v("DJ Max", { category: "Music & DJ", status: "considering", cost: 1500 }),
  v("Flores", { category: "Flowers & decor", status: "cancelled", cost: 800 }),
];
const payments = [
  p("d1", "Hacienda", 4000, { label: "Deposit", paid_on: "2026-02-01" }),
  p("d2", "Hacienda", 8000, { due_date: "2026-05-01" }),
  p("d3", "Foto Luz", 1000, { due_date: "2026-03-10" }),
  p("d4", "Flores", 200, { paid_on: "2026-01-10" }),
  p("d5", "Flores", 600, { due_date: "2026-03-01" }),
];

describe("budget totals", () => {
  it("adds up booked, paid, still to pay and the estimate", () => {
    const t = budgetTotals(20000, vendors, payments);
    expect(t).toMatchObject({ budget: 20000, booked: 15000, paid: 4200, toPay: 11000, estimated: 16500, left: 5000, over: false });
    expect(budgetTotals(14000, vendors, payments).over).toBe(true);
    expect(budgetTotals(null, [], []).left).toBeNull();
  });

  it("groups vendors by category in planning order", () => {
    expect(byCategory(vendors).map((g) => g.category)).toEqual(["Venue", "Photography", "Music & DJ", "Flowers & decor"]);
    expect(byCategory(vendors)[2]).toMatchObject({ booked: 0, estimated: 1500 });
  });

  it("lists unpaid payments by due date, flags overdue ones and skips cancelled vendors", () => {
    const up = upcomingPayments(vendors, payments, "2026-03-15");
    expect(up.map((x) => x.id)).toEqual(["d3", "d2"]);
    expect(up[0]).toMatchObject({ vendor: "Foto Luz", overdue: true, days: -5 });
    expect(up[1]).toMatchObject({ overdue: false, days: 47 });
  });

  it("formats money and exports one row per vendor", () => {
    expect(money(12000, "USD")).toBe("$12,000");
    expect(money(99.5, "USD")).toBe("$99.50");
    expect(money(10, "ZZZ")).toContain("10");
    const rows = budgetCsvRows(vendors, payments);
    expect(rows[0]).toMatchObject({ vendor: "Hacienda", paid: 4000, balance: 8000, next_payment: "8000 on 2026-05-01" });
    expect(rows[2].balance).toBe("");
  });
});
