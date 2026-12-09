"use client";
import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type ReactNode } from "react";
import { guestStatus } from "@/lib/messaging/audience";
import { STATUS_LABELS } from "@/lib/messaging/status";
import { bucketOf, NEEDS, needLabel, SUGGESTED_TAGS, type Bucket } from "@/lib/guests/profile";
import type { GuestWithContext, MessageStatus, RsvpStatus, SeatingConstraintRow, SessionRow } from "@/lib/types";
import { Badge, Button, Input, Select, Textarea } from "@/components/ui";
import { addConstraint, deleteConstraint } from "../seating/actions";
import { confirmFinalCount, deleteGuest, setRsvp, updateGuest } from "./actions";

interface Props {
  eventId: string;
  guests: GuestWithContext[];
  sessions: SessionRow[];
  mealOptions: string[];
  constraints: SeatingConstraintRow[];
  tableOf: Record<string, string>;
  lastMessage: Record<string, { email?: string; whatsapp?: string }>;
  canEdit: boolean;
  rsvpBase: string;
  finalCount: { due: string | null; count: number | null; at: string | null };
  addPanel: ReactNode;
}

const NO_MEAL = "__none";
const BUCKETS: { k: Bucket | "all"; label: string }[] = [{ k: "attending", label: "Attending" }, { k: "waiting", label: "Waiting" }, { k: "declined", label: "Declined" }, { k: "all", label: "All" }];
const fullName = (g: GuestWithContext) => `${g.first_name} ${g.last_name ?? ""}`.trim();
const fmtDate = (d: string) => new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export function GuestList(p: Props) {
  const { eventId, guests, canEdit } = p;
  const [q, setQ] = useState("");
  const [bucket, setBucket] = useState<Bucket | "all">("all");
  const [meal, setMeal] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [pending, start] = useTransition();

  const buckets = useMemo(() => {
    const c = { attending: 0, waiting: 0, declined: 0, all: guests.length };
    for (const g of guests) c[bucketOf(guestStatus(g))]++;
    return c;
  }, [guests]);
  const attending = guests.filter((g) => guestStatus(g) === "yes");
  const meals = useMemo(() => {
    const opts = [...new Set([...p.mealOptions, ...attending.map((g) => g.meal).filter((m): m is string => !!m)])];
    return [...opts.map((m) => [m, attending.filter((g) => g.meal === m).length] as const), [NO_MEAL, attending.filter((g) => !g.meal).length] as const];
  }, [p.mealOptions, attending]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return guests.filter((g) =>
      (!t || `${fullName(g)} ${g.household.name} ${g.email ?? ""} ${g.phone ?? ""} ${g.meal ?? ""} ${g.tags.join(" ")}`.toLowerCase().includes(t)) &&
      (bucket === "all" || bucketOf(guestStatus(g)) === bucket) &&
      (meal === null || (meal === NO_MEAL ? !g.meal && guestStatus(g) === "yes" : g.meal === meal)),
    ).sort((a, b) => a.first_name.localeCompare(b.first_name) || (a.last_name ?? "").localeCompare(b.last_name ?? ""));
  }, [guests, q, bucket, meal]);

  function exportCsv() {
    const data = rows.map((g) => ({
      first_name: g.first_name, last_name: g.last_name ?? "", household: g.household.name, side: g.household.side ?? "",
      email: g.email ?? "", phone: g.phone ?? "", status: bucketOf(guestStatus(g)), meal: g.meal ?? "", dietary: g.dietary ?? "",
      tags: [...g.tags, ...g.household.tags].join(", "), needs: g.needs.map(needLabel).join(", "), child: g.is_child ? "yes" : "",
      table: p.tableOf[g.id] ?? "",
      ...Object.fromEntries(p.sessions.map((s) => [s.name, g.rsvps.find((r) => r.session_id === s.id)?.status ?? "pending"])),
      rsvp_link: p.rsvpBase + g.household.token,
    }));
    const blob = new Blob(["﻿" + Papa.unparse(data)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "guest-list.csv";
    a.click();
  }

  const pct = Math.round((buckets.attending / Math.max(guests.length, 1)) * 100);
  const fc = p.finalCount;
  const overdue = fc.due && !fc.count && fc.due < new Date().toISOString().slice(0, 10);
  const selected = open ? guests.find((g) => g.id === open) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex items-baseline gap-2"><span className="text-5xl font-semibold tabular-nums">{buckets.attending}</span><span className="text-stone-500">of {guests.length} attending</span></div>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-stone-100">
            <div className="bg-emerald-500" style={{ width: `${pct}%` }} />
            <div className="bg-amber-400" style={{ width: `${(buckets.waiting / Math.max(guests.length, 1)) * 100}%` }} />
            <div className="bg-red-400" style={{ width: `${(buckets.declined / Math.max(guests.length, 1)) * 100}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-stone-100 p-1">
            {BUCKETS.map((b) => (
              <button key={b.k} onClick={() => { setBucket(b.k); setMeal(null); }}
                className={`rounded-xl py-2 text-center transition ${bucket === b.k ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>
                <div className="text-xs font-medium">{b.label}</div><div className="text-lg font-semibold tabular-nums">{buckets[b.k]}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${fc.count ? "bg-emerald-50 text-emerald-600" : overdue ? "bg-red-50 text-red-600" : "bg-stone-100"}`}>☷</div>
            <div className="flex-1">
              <div className="font-semibold">Your final guest count</div>
              <div className={`text-sm ${overdue ? "text-red-600" : "text-stone-500"}`}>
                {fc.count ? `Confirmed ${fc.count} on ${fmtDate(fc.at!)}` : fc.due ? `${overdue ? "Was due" : "Due"} ${fmtDate(fc.due)} · ${buckets.waiting} still waiting` : `Set a due date in Settings · ${buckets.waiting} still waiting`}
              </div>
            </div>
            <div className="text-right"><div className="text-3xl font-semibold tabular-nums">{fc.count ?? buckets.attending}</div><div className="text-xs text-stone-500">{fc.count ? "confirmed" : "attending"}</div></div>
          </div>
          {canEdit && (fc.count
            ? <Button variant="secondary" disabled={pending} onClick={() => start(() => confirmFinalCount(eventId, null))}>Reopen the count</Button>
            : <button disabled={pending} onClick={() => confirm(`Confirm ${buckets.attending} guests as your final count?`) && start(() => confirmFinalCount(eventId, buckets.attending))}
                className="rounded-full bg-marigold py-3 font-semibold text-white hover:bg-marigold-dark disabled:opacity-50">Confirm {buckets.attending} guests</button>)}
        </section>
      </div>

      <section className="rounded-3xl border border-stone-200 bg-white p-6">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Meals</h2><span className="text-xs text-stone-500">attending guests</span></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {meals.map(([m, n]) => (
            <button key={m} onClick={() => { setMeal(meal === m ? null : m); setBucket(m === NO_MEAL ? "attending" : "all"); }}
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${meal === m ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 hover:border-stone-400"}`}>
              <span className="text-sm">{m === NO_MEAL ? "No meal yet" : m}</span><span className="text-lg font-semibold tabular-nums">{n}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          <Input placeholder="Search guests" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-48 flex-1 rounded-full" />
          <Button variant="secondary" onClick={exportCsv}>Export</Button>
          {canEdit && <Button onClick={() => setShowAdd((s) => !s)}>{showAdd ? "Close" : "Add guests"}</Button>}
        </div>
        {showAdd && <div className="border-b border-stone-100 bg-stone-50 p-4">{p.addPanel}</div>}
        <ul className="divide-y divide-stone-100">
          {rows.map((g) => {
            const st = guestStatus(g);
            return (
              <li key={g.id}>
                <button onClick={() => setOpen(g.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{fullName(g)}{g.is_child && <span className="ml-1 text-xs text-stone-400">child</span>}{g.is_plus_one && <span className="ml-1 text-xs text-stone-400">+1</span>}</div>
                    <div className="truncate text-sm text-stone-500">{[g.household.name, g.household.side && `${g.household.side}'s side`, p.tableOf[g.id] && `Table ${p.tableOf[g.id]}`].filter(Boolean).join(" · ")}</div>
                  </div>
                  {g.needs.length > 0 && <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-800 sm:inline">{needLabel(g.needs[0])}{g.needs.length > 1 ? ` +${g.needs.length - 1}` : ""}</span>}
                  {g.meal && <span className="rounded-full bg-marigold/15 px-2.5 py-0.5 text-xs font-medium text-marigold-dark">{g.meal}</span>}
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${st === "yes" ? "bg-emerald-700 text-white" : st === "no" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                    {st === "yes" ? "Attending" : st === "no" ? "Declined" : st === "maybe" ? "Maybe" : "Waiting"}
                  </span>
                  <span className="text-stone-300">›</span>
                </button>
              </li>
            );
          })}
        </ul>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-stone-500">{guests.length ? "No guests match." : "No guests yet — add your first household."}</p>}
      </section>

      {selected && <GuestDrawer {...p} guest={selected} onClose={() => setOpen(null)} />}
    </div>
  );
}

function GuestDrawer({ eventId, guest: g, guests, sessions, mealOptions, constraints, lastMessage, canEdit, rsvpBase, tableOf, onClose }: Props & { guest: GuestWithContext; onClose: () => void }) {
  const [, start] = useTransition();
  const router = useRouter();
  const [newTag, setNewTag] = useState("");
  const [apartWith, setApartWith] = useState("");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = (patch: Omit<Parameters<typeof updateGuest>[1], "id">) => start(async () => {
    const r = await updateGuest(eventId, { ...patch, id: g.id });
    setErr(r && !r.ok ? r.message ?? "Couldn't save" : null);
  });
  const allTags = [...new Set([...SUGGESTED_TAGS, ...guests.flatMap((x) => x.tags)])];
  const mine = constraints.filter((c) => c.guest_a === g.id || c.guest_b === g.id);
  const other = (c: SeatingConstraintRow) => guests.find((x) => x.id === (c.guest_a === g.id ? c.guest_b : c.guest_a));
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside className="h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-white px-5 py-4">
          <div><div className="text-lg font-semibold">{fullName(g)}</div><div className="text-xs text-stone-500">{g.household.name}{tableOf[g.id] ? ` · Table ${tableOf[g.id]}` : ""}</div></div>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-100 text-lg" aria-label="Close">×</button>
        </header>
        <div className="space-y-6 p-5" key={g.id}>
          {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
          <section className="grid grid-cols-2 gap-2">
            <label className="text-xs text-stone-500">First name<Input defaultValue={g.first_name} disabled={!canEdit} onBlur={(e) => e.target.value && e.target.value !== g.first_name && save({ first_name: e.target.value })} /></label>
            <label className="text-xs text-stone-500">Last name<Input defaultValue={g.last_name ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.last_name ?? "") && save({ last_name: e.target.value || null })} /></label>
            <label className="text-xs text-stone-500">Email<Input type="email" defaultValue={g.email ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.email ?? "") && save({ email: e.target.value || null })} /></label>
            <label className="text-xs text-stone-500">Mobile (WhatsApp)<Input defaultValue={g.phone ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.phone ?? "") && save({ phone: e.target.value || null })} /></label>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">RSVP</h3>
            <div className="space-y-2">
              {sessions.map((s) => {
                const st = g.rsvps.find((r) => r.session_id === s.id)?.status ?? "pending";
                return (
                  <div key={s.id} className="flex items-center justify-between gap-2">
                    <span className="text-sm">{s.name}</span>
                    <div className="flex gap-1">
                      {(["yes", "maybe", "no", "pending"] as RsvpStatus[]).map((o) => (
                        <button key={o} disabled={!canEdit} onClick={() => start(() => setRsvp(eventId, g.id, s.id, o))} className={chip(st === o) + " px-2.5 py-0.5 text-xs"}>
                          {o === "yes" ? "Attending" : o === "no" ? "Declined" : o === "maybe" ? "Maybe" : "Waiting"}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-1">
              {lastMessage[g.id]?.email && <Badge tone={lastMessage[g.id].email!}>Email · {STATUS_LABELS[lastMessage[g.id].email as MessageStatus]}</Badge>}
              {lastMessage[g.id]?.whatsapp && <Badge tone={lastMessage[g.id].whatsapp!}>WhatsApp · {STATUS_LABELS[lastMessage[g.id].whatsapp as MessageStatus]}</Badge>}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Meal</h3>
            <div className="flex flex-wrap gap-2">
              {mealOptions.map((m) => <button key={m} disabled={!canEdit} onClick={() => save({ meal: g.meal === m ? null : m })} className={chip(g.meal === m)}>{m}</button>)}
            </div>
            <label className="mt-3 block text-xs text-stone-500">Allergies or dietary needs<Input defaultValue={g.dietary ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.dietary ?? "") && save({ dietary: e.target.value || null })} /></label>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Tags</h3>
            <div className="flex flex-wrap gap-2">
              {allTags.map((t) => <button key={t} disabled={!canEdit} onClick={() => save({ tags: toggle(g.tags, t) })} className={chip(g.tags.includes(t))}>{t}</button>)}
              {canEdit && (
                <form onSubmit={(e) => { e.preventDefault(); if (newTag.trim()) { save({ tags: [...new Set([...g.tags, newTag.trim()])] }); setNewTag(""); } }}>
                  <input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="+ Tag" className="w-24 rounded-full border border-dashed border-stone-300 px-3 py-1 text-sm outline-none focus:border-stone-500" />
                </form>
              )}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Needs</h3>
            <div className="flex flex-wrap gap-2">
              {NEEDS.map((n) => <button key={n.id} disabled={!canEdit} onClick={() => save({ needs: toggle(g.needs, n.id) })} className={chip(g.needs.includes(n.id))}>{n.label}</button>)}
            </div>
            <p className="mt-1 text-xs text-stone-400">Suggest seating puts wheelchairs, walkers and “near an exit” close to the doors, and “away from the speakers” far from the DJ.</p>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Keep apart from</h3>
            <div className="flex flex-wrap gap-2">
              {mine.filter((c) => c.kind === "apart").map((c) => (
                <span key={c.id} className="flex items-center gap-1 rounded-full bg-marigold px-3 py-1 text-sm text-white">
                  {other(c) ? fullName(other(c)!) : "?"}
                  {canEdit && <button onClick={() => start(() => deleteConstraint(eventId, c.id).then(() => router.refresh()))} aria-label="Remove">×</button>}
                </span>
              ))}
            </div>
            {canEdit && (
              <div className="mt-2 flex gap-2">
                <Select value={apartWith} onChange={(e) => setApartWith(e.target.value)}>
                  <option value="">Choose a guest…</option>
                  {guests.filter((x) => x.id !== g.id).sort((a, b) => fullName(a).localeCompare(fullName(b))).map((x) => <option key={x.id} value={x.id}>{fullName(x)}</option>)}
                </Select>
                <Button variant="secondary" disabled={!apartWith} onClick={() => start(async () => { await addConstraint(eventId, "apart", g.id, apartWith); setApartWith(""); router.refresh(); })}>Add</Button>
              </div>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold">Notes</h3>
            <Textarea defaultValue={g.notes ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.notes ?? "") && save({ notes: e.target.value || null })} placeholder="Only you can see these" />
          </section>

          <section className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
            <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(rsvpBase + g.household.token); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? "Copied!" : "Copy RSVP link"}
            </Button>
            {canEdit && <Button variant="danger" onClick={() => { if (confirm(`Delete ${fullName(g)}?`)) start(async () => { await deleteGuest(eventId, g.id); onClose(); }); }}>Delete guest</Button>}
          </section>
        </div>
      </aside>
    </div>
  );
}
