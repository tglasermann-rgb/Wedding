"use client";
import Papa from "papaparse";
import { useState, useTransition } from "react";
import {
  budgetCsvRows, budgetTotals, byCategory, CATEGORIES, CURRENCIES, money, paidFor, STATUS_LABEL, upcomingPayments,
  type BudgetRow, type PaymentRow, type VendorRow, type VendorStatus,
} from "@/lib/budget";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { deletePayment, deleteVendor, saveBudget, savePayment, saveVendor, setPaid } from "./actions";

const STATUS_TONE: Record<VendorStatus, string> = {
  considering: "bg-amber-50 text-amber-800", booked: "bg-emerald-50 text-emerald-800", cancelled: "bg-stone-100 text-stone-500 line-through",
};
const toNum = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[^0-9.]/g, "");
  return s ? Number(s) : null;
};
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

function dueText(days: number | null) {
  if (days === null) return "No date";
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days <= 60) return `In ${days} days`;
  return `In ${Math.round(days / 30)} months`;
}

export function BudgetBoard({ eventId, canEdit, today, budget, vendors, payments }: {
  eventId: string; canEdit: boolean; today: string; budget: BudgetRow | null; vendors: VendorRow[]; payments: PaymentRow[];
}) {
  const currency = budget?.currency ?? "USD";
  const $ = (n: number | null | undefined) => money(n, currency);
  const t = budgetTotals(budget?.total ?? null, vendors, payments);
  const upcoming = upcomingPayments(vendors, payments, today);
  const groups = byCategory(vendors);
  const [open, setOpen] = useState<string | null>(null);
  const [addCategory, setAddCategory] = useState("");
  const [, start] = useTransition();
  const base = Math.max(t.budget ?? 0, t.booked, 1);

  function exportCsv() {
    const blob = new Blob(["﻿" + Papa.unparse(budgetCsvRows(vendors, payments))], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "budget.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight">Budget & vendors</h1>
          <p className="text-sm text-stone-500">Who you hired, what it costs, and what’s still to pay.</p>
        </div>
        {vendors.length > 0 && <Button variant="secondary" size="sm" onClick={exportCsv}>Export CSV</Button>}
      </div>

      <section className="rounded-3xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <BudgetTotal eventId={eventId} canEdit={canEdit} budget={budget} />
          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">
            <Stat label="Booked" value={$(t.booked)} tone="text-stone-900" />
            <Stat label="Paid" value={$(t.paid)} tone="text-emerald-700" />
            <Stat label="Still to pay" value={$(t.toPay)} tone="text-amber-700" />
          </div>
        </div>
        <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden>
          <div className="bg-emerald-500" style={{ width: `${(Math.min(t.paid, t.booked) / base) * 100}%` }} />
          <div className={t.over ? "bg-red-400" : "bg-marigold"} style={{ width: `${(Math.max(0, t.booked - t.paid) / base) * 100}%` }} />
        </div>
        <p className={`mt-3 text-sm ${t.over ? "font-medium text-red-700" : "text-stone-500"}`}>
          {t.left === null ? "Set a budget to see how much is left."
            : t.over ? `${$(-t.left!)} over budget with what’s booked.`
            : `${$(t.left)} of your budget isn’t booked yet.`}
          {t.estimated > t.booked && <> With the vendors you’re considering: {$(t.estimated)}{t.budget !== null && t.estimated > t.budget ? " — over budget" : ""}.</>}
        </p>
      </section>

      {upcoming.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
          <header className="border-b border-stone-100 px-5 py-3 text-sm font-semibold text-stone-600">Payments coming up · {upcoming.length}</header>
          <ul className="divide-y divide-stone-100">
            {upcoming.slice(0, 8).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className={`h-2 w-2 shrink-0 rounded-full ${p.overdue ? "bg-red-500" : p.days !== null && p.days <= 14 ? "bg-amber-400" : "bg-stone-300"}`} />
                <span className="min-w-0 flex-1"><b>{p.vendor}</b> · {p.label}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${p.overdue ? "bg-red-50 text-red-700" : "bg-stone-100 text-stone-600"}`}>{dueText(p.days)}</span>
                <span className="w-24 shrink-0 text-right font-semibold tabular-nums">{$(p.amount)}</span>
                {canEdit && <Button size="sm" variant="secondary" onClick={() => start(() => setPaid(eventId, p.id, today))}>Mark paid</Button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {canEdit && <NewVendor eventId={eventId} category={addCategory} onCategory={setAddCategory} />}

      {vendors.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <p className="font-medium">No vendors yet.</p>
          <p className="mt-1 text-sm text-stone-500">Add the ones you’re talking to — even before you book, so you can compare quotes.</p>
          {canEdit && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {CATEGORIES.slice(0, 10).map((c) => (
                <button key={c.name} onClick={() => { setAddCategory(c.name); document.getElementById("vendor-name")?.focus(); }}
                  className="rounded-full border border-stone-200 px-3 py-1 text-sm text-stone-600 hover:border-marigold hover:text-stone-900">{c.name}</button>
              ))}
            </div>
          )}
        </div>
      ) : groups.map((g) => {
        const share = CATEGORIES.find((c) => c.name === g.category)?.share;
        return (
          <section key={g.category} className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
            <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-stone-100 px-5 py-3 text-sm">
              <span className="font-semibold text-stone-700">{g.category}</span>
              <span className="text-stone-500 tabular-nums">
                {g.booked ? `${$(g.booked)} booked` : g.estimated ? `~${$(g.estimated)} estimated` : ""}
                {t.budget && share ? <span className="text-stone-400"> · usually ~{share}% ({$(Math.round((t.budget * share) / 100))})</span> : null}
              </span>
            </header>
            <ul className="divide-y divide-stone-100">
              {g.vendors.map((v) => (
                <VendorItem key={v.id} eventId={eventId} v={v} canEdit={canEdit} today={today} currency={currency}
                  payments={payments.filter((p) => p.vendor_id === v.id)} open={open === v.id} onToggle={() => setOpen(open === v.id ? null : v.id)} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-4 py-3">
      <div className="text-xs text-stone-500">{label}</div>
      <div className={`text-xl font-semibold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}

function BudgetTotal({ eventId, canEdit, budget }: { eventId: string; canEdit: boolean; budget: BudgetRow | null }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const currency = budget?.currency ?? "USD";
  if (!editing) {
    return (
      <div>
        <div className="text-xs font-semibold tracking-[0.15em] text-stone-500 uppercase">Total budget</div>
        <div className="mt-1 text-4xl font-semibold tabular-nums">{budget?.total != null ? money(budget.total, currency) : "—"}</div>
        {canEdit && <button onClick={() => setEditing(true)} className="mt-1 text-sm font-medium text-marigold-dark hover:underline">{budget?.total != null ? "Change" : "Set your budget"}</button>}
      </div>
    );
  }
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      start(async () => { await saveBudget(eventId, { total: toNum(f.get("total")), currency: String(f.get("currency")) }); setEditing(false); });
    }}>
      <Field label="Total budget"><Input name="total" inputMode="decimal" autoFocus defaultValue={budget?.total ?? ""} placeholder="30000" className="w-36" /></Field>
      <Field label="Currency">
        <Select name="currency" defaultValue={currency} className="w-24">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select>
      </Field>
      <Button disabled={pending}>Save</Button>
      <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
    </form>
  );
}

function CategoryList() {
  return <datalist id="vendor-categories">{CATEGORIES.map((c) => <option key={c.name} value={c.name} />)}</datalist>;
}

function NewVendor({ eventId, category, onCategory }: { eventId: string; category: string; onCategory: (c: string) => void }) {
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap gap-2 rounded-3xl border border-stone-200 bg-white p-3" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      start(async () => {
        await saveVendor(eventId, null, {
          name: str(f, "name") ?? "", category: str(f, "category") ?? "Other", status: f.get("status") as VendorStatus, cost: toNum(f.get("cost")),
          contact_name: null, email: null, phone: null, website: null, notes: null,
        });
        form.reset();
        onCategory("");
      });
    }}>
      <Input id="vendor-name" name="name" required placeholder="Add a vendor…" className="min-w-40 flex-1 rounded-full" />
      <Input name="category" list="vendor-categories" placeholder="Category" value={category} onChange={(e) => onCategory(e.target.value)} className="w-44 rounded-full" />
      <CategoryList />
      <Input name="cost" inputMode="decimal" placeholder="Cost" className="w-28 rounded-full" />
      <Select name="status" defaultValue="considering" className="w-36 rounded-full">
        <option value="considering">Considering</option><option value="booked">Booked</option>
      </Select>
      <Button disabled={pending} className="rounded-full">Add</Button>
    </form>
  );
}

function VendorItem({ eventId, v, canEdit, today, currency, payments, open, onToggle }: {
  eventId: string; v: VendorRow; canEdit: boolean; today: string; currency: string; payments: PaymentRow[]; open: boolean; onToggle: () => void;
}) {
  const [pending, start] = useTransition();
  const paid = paidFor(v.id, payments);
  const balance = v.status === "booked" && v.cost != null ? Math.max(0, v.cost - paid) : null;
  const contact = [v.contact_name, v.phone, v.email].filter(Boolean).join(" · ");
  return (
    <li>
      <button onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 px-5 py-3 text-left hover:bg-stone-50">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{v.name}</div>
          {contact && <div className="truncate text-xs text-stone-500">{contact}</div>}
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_TONE[v.status]}`}>{STATUS_LABEL[v.status]}</span>
        <div className="w-32 shrink-0 text-right text-sm tabular-nums">
          <div className="font-semibold">{v.cost != null ? money(v.cost, currency) : "—"}</div>
          {balance !== null && <div className="text-xs text-stone-500">{balance === 0 ? "Paid in full" : `${money(balance, currency)} to pay`}</div>}
        </div>
        <span className="text-stone-300">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <div className="space-y-5 border-t border-stone-100 bg-stone-50/60 px-5 py-4">
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            start(() => saveVendor(eventId, v.id, {
              name: str(f, "name") ?? v.name, category: str(f, "category") ?? "Other", status: f.get("status") as VendorStatus, cost: toNum(f.get("cost")),
              contact_name: str(f, "contact_name"), email: str(f, "email"), phone: str(f, "phone"), website: str(f, "website"), notes: str(f, "notes"),
            }));
          }}>
            <fieldset disabled={!canEdit || pending} className="contents">
              <Field label="Vendor"><Input name="name" required defaultValue={v.name} /></Field>
              <Field label="Category"><Input name="category" list="vendor-categories" defaultValue={v.category} /><CategoryList /></Field>
              <Field label="Status">
                <Select name="status" defaultValue={v.status}>
                  <option value="considering">Considering</option><option value="booked">Booked</option><option value="cancelled">Cancelled</option>
                </Select>
              </Field>
              <Field label={v.status === "booked" ? "Total cost" : "Quote / estimate"}><Input name="cost" inputMode="decimal" defaultValue={v.cost ?? ""} /></Field>
              <Field label="Contact person"><Input name="contact_name" defaultValue={v.contact_name ?? ""} /></Field>
              <Field label="Phone"><Input name="phone" type="tel" defaultValue={v.phone ?? ""} /></Field>
              <Field label="Email"><Input name="email" type="email" defaultValue={v.email ?? ""} /></Field>
              <Field label="Website"><Input name="website" defaultValue={v.website ?? ""} placeholder="https://" /></Field>
              <div className="sm:col-span-2"><Field label="Notes"><Textarea name="notes" defaultValue={v.notes ?? ""} placeholder="What’s included, cancellation terms, arrival time…" /></Field></div>
              {canEdit && (
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <Button disabled={pending}>Save</Button>
                  {v.website && <a href={/^https?:\/\//.test(v.website) ? v.website : `https://${v.website}`} target="_blank" rel="noreferrer" className="self-center text-sm text-marigold-dark hover:underline">Open website</a>}
                  <Button type="button" variant="danger" className="ml-auto" onClick={() => confirm(`Delete ${v.name} and its payments?`) && start(() => deleteVendor(eventId, v.id))}>Delete vendor</Button>
                </div>
              )}
            </fieldset>
          </form>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-stone-700">Payments{v.cost != null && payments.length > 0 ? ` · ${money(paid, currency)} of ${money(v.cost, currency)} paid` : ""}</h3>
            {payments.length === 0 && <p className="mb-2 text-sm text-stone-500">Add the deposit and the remaining payments with their due dates — they’ll show up under “Payments coming up”.</p>}
            <ul className="space-y-1">
              {payments.map((p) => (
                <li key={p.id} className="group flex flex-wrap items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm">
                  <input type="checkbox" disabled={!canEdit} checked={!!p.paid_on} aria-label={p.paid_on ? "Mark as not paid" : "Mark as paid"}
                    onChange={(e) => start(() => setPaid(eventId, p.id, e.target.checked ? today : null))} className="h-4 w-4 accent-emerald-600" />
                  <span className={`min-w-0 flex-1 ${p.paid_on ? "text-stone-400" : ""}`}>{p.label}</span>
                  <span className="text-xs text-stone-500">{p.paid_on ? `Paid ${p.paid_on}` : p.due_date ? `Due ${p.due_date}` : "No due date"}</span>
                  <span className="w-24 text-right font-semibold tabular-nums">{money(p.amount, currency)}</span>
                  {canEdit && <button className="text-xs text-stone-300 opacity-0 group-hover:opacity-100 hover:text-red-700" aria-label="Delete payment"
                    onClick={() => confirm(`Delete the payment “${p.label}”?`) && start(() => deletePayment(eventId, p.id))}>✕</button>}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const f = new FormData(form);
                const amt = toNum(f.get("amount"));
                if (amt === null) return;
                start(async () => {
                  await savePayment(eventId, v.id, null, { label: str(f, "label") ?? (payments.length ? "Payment" : "Deposit"), amount: amt, due_date: str(f, "due_date"), paid_on: f.get("paid") ? today : null });
                  form.reset();
                });
              }}>
                <Input name="label" placeholder={payments.length ? "Payment" : "Deposit"} className="w-36" />
                <Input name="amount" inputMode="decimal" required placeholder="Amount" className="w-28" />
                <Input name="due_date" type="date" className="w-40" aria-label="Due date" />
                <label className="flex items-center gap-1.5 text-sm text-stone-600"><input type="checkbox" name="paid" className="h-4 w-4 accent-emerald-600" /> Already paid</label>
                <Button size="sm" disabled={pending}>Add payment</Button>
              </form>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
