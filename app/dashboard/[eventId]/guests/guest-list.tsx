"use client";
import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { guestStatus } from "@/lib/messaging/audience";
import { STATUS_LABELS } from "@/lib/messaging/status";
import { kindOf } from "@/lib/guests/invitation";
import { NEEDS, needLabel, SUGGESTED_TAGS } from "@/lib/guests/profile";
import type { GuestWithContext, MessageStatus, RsvpStatus, SeatingConstraintRow, SessionRow } from "@/lib/types";
import { Badge, Button, Input, Select, Textarea } from "@/components/ui";
import { addConstraint, deleteConstraint } from "../seating/actions";
import { isInvitedTo } from "@/lib/sessions";
import { addPerson, confirmFinalCount, deleteGuest, deleteInvitation, setInvites, setRsvp, updateGuest, updateInvitation } from "./actions";

export interface HouseholdInfo { id: string; name: string; token: string; side: string | null; tags: string[]; notes: string | null; max_plus_ones: number }

interface Props {
  eventId: string;
  guests: GuestWithContext[];
  households: HouseholdInfo[];
  sessions: SessionRow[];
  constraints: SeatingConstraintRow[];
  tableOf: Record<string, string>;
  lastMessage: Record<string, { email?: string; whatsapp?: string }>;
  canEdit: boolean;
  /** "Keep apart" rules belong to seating, so they need seating edit rights. */
  canEditSeating: boolean;
  rsvpBase: string;
  inviteBase: string;
  finalCount: { due: string | null; count: number | null; at: string | null };
  addPanel: ReactNode;
  /** Shown above the list (possible duplicates) and below it (recently deleted). */
  top?: ReactNode;
  bottom?: ReactNode;
}

type InvStatus = "coming" | "waiting" | "declined";
interface Inv { h: HouseholdInfo; people: GuestWithContext[]; email: string | null; phone: string | null; contactId: string | null; status: InvStatus; coming: number }

const FILTERS: { k: InvStatus | "all"; label: string }[] = [{ k: "coming", label: "Coming" }, { k: "waiting", label: "Waiting" }, { k: "declined", label: "Not coming" }, { k: "all", label: "All" }];
const fullName = (g: GuestWithContext) => `${g.first_name} ${g.last_name ?? ""}`.trim();
const fmtDate = (d: string) => new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const KIND_LABEL = { single: "1 person", couple: "Couple", family: "Family" } as const;

/** "+1 allowed" until the guest names their plus one at RSVP, then "+1 added". */
function plusOneLabel(i: Inv): string | null {
  if (!i.h.max_plus_ones) return null;
  const used = i.people.filter((g) => g.is_plus_one).length;
  const n = i.h.max_plus_ones;
  return used >= n ? `+${n} added` : `+${n} allowed`;
}

function buildInvitations(households: HouseholdInfo[], guests: GuestWithContext[]): Inv[] {
  const by = new Map<string, GuestWithContext[]>();
  for (const g of guests) by.set(g.household_id, [...(by.get(g.household_id) ?? []), g]);
  return households.filter((h) => by.has(h.id)).map((h) => {
    const people = by.get(h.id)!;
    const withEmail = people.find((g) => g.email), withPhone = people.find((g) => g.phone);
    const st = people.map((g) => guestStatus(g));
    const coming = st.filter((x) => x === "yes").length;
    const status: InvStatus = coming > 0 ? "coming" : st.every((x) => x === "no") ? "declined" : "waiting";
    return { h, people, email: withEmail?.email ?? null, phone: withPhone?.phone ?? null, contactId: (withEmail ?? withPhone ?? people[0]).id, status, coming };
  });
}

export function GuestList(p: Props) {
  const { eventId, guests, canEdit } = p;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<InvStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(guests.length === 0);
  const [pending, start] = useTransition();
  // Events only some guests are invited to (Shabbat, welcome party…): filter by them and invite in bulk.
  const chosenOnly = p.sessions.filter((s) => !s.invite_all);
  const [ev, setEv] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [bulkEv, setBulkEv] = useState("");
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);

  const invs = useMemo(() => buildInvitations(p.households, guests), [p.households, guests]);
  const counts = useMemo(() => {
    const c = { coming: 0, waiting: 0, declined: 0, all: invs.length };
    for (const i of invs) c[i.status]++;
    return c;
  }, [invs]);
  const peopleComing = guests.filter((g) => guestStatus(g) === "yes").length;
  const peopleWaiting = guests.filter((g) => { const s = guestStatus(g); return s === "pending" || s === "maybe"; }).length;
  const peopleDeclined = guests.length - peopleComing - peopleWaiting;

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return invs.filter((i) =>
      (!t || `${i.h.name} ${i.people.map(fullName).join(" ")} ${i.email ?? ""} ${i.phone ?? ""} ${i.h.tags.join(" ")} ${i.h.side ?? ""}`.toLowerCase().includes(t)) &&
      (filter === "all" || i.status === filter) &&
      (!ev || i.people.some((g) => isInvitedTo(g, ev))),
    ).sort((a, b) => a.h.name.localeCompare(b.h.name));
  }, [invs, q, filter, ev]);

  // The matrix: one checkbox per invitation per event. Ticks show at once; the server catches up.
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [matrixErr, setMatrixErr] = useState<string | null>(null);
  const saved = (i: Inv, sid: string): boolean | "some" => {
    const n = i.people.filter((g) => isInvitedTo(g, sid)).length;
    return n === 0 ? false : n === i.people.length ? true : "some";
  };
  // Once the list reloads with a tick saved, the saved value takes over.
  useEffect(() => setTicks((t) => {
    const byId = new Map(invs.map((i) => [i.h.id, i]));
    const left = Object.entries(t).filter(([k, v]) => { const [hid, sid] = k.split(":"); const i = byId.get(hid); return i && saved(i, sid) !== v; });
    return left.length === Object.keys(t).length ? t : Object.fromEntries(left);
  }), [invs]);
  const cell = (i: Inv, sid: string): boolean | "some" => {
    const k = `${i.h.id}:${sid}`;
    return k in ticks ? ticks[k] : saved(i, sid);
  };
  function toggleCell(i: Inv, sid: string) {
    const on = cell(i, sid) !== true;
    const k = `${i.h.id}:${sid}`;
    setTicks((t) => ({ ...t, [k]: on }));
    setMatrixErr(null);
    start(async () => {
      const r = await setInvites(eventId, sid, i.people.map((g) => g.id), on);
      if (!r?.ok) {
        setTicks((t) => { const n = { ...t }; delete n[k]; return n; });
        setMatrixErr(r?.message ?? "Couldn’t save");
      }
    });
  }
  const invitedCount = (sid: string) => invs.filter((i) => cell(i, sid) !== false).length;
  const showPick = canEdit && chosenOnly.length > 0;

  const togglePick = (id: string) => setPicked((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  function bulk(invited: boolean) {
    const sid = bulkEv || chosenOnly[0]?.id;
    if (!sid) return;
    const ids = invs.filter((i) => picked.has(i.h.id)).flatMap((i) => i.people.map((g) => g.id));
    const name = p.sessions.find((s) => s.id === sid)?.name ?? "the event";
    start(async () => {
      const r = await setInvites(eventId, sid, ids, invited);
      setBulkMsg(r?.ok ? `${picked.size} ${picked.size === 1 ? "invitation" : "invitations"} ${invited ? "invited to" : "taken off"} ${name}.` : r?.message ?? "Couldn’t save");
      if (r?.ok) setPicked(new Set());
    });
  }

  function exportCsv() {
    const data = rows.flatMap((i) => i.people.map((g) => ({
      invitation: i.h.name, first_name: g.first_name, last_name: g.last_name ?? "", child: g.is_child ? "yes" : "",
      email: i.email ?? "", phone: i.phone ?? "", side: i.h.side ?? "", status: guestStatus(g), dietary: g.dietary ?? "",
      tags: [...new Set([...i.h.tags, ...g.tags])].join(", "), needs: g.needs.map(needLabel).join(", "), table: p.tableOf[g.id] ?? "",
      // Which events this person is invited to, in the format the import reads back.
      ...(p.sessions.length > 1 ? { events: p.sessions.filter((s) => isInvitedTo(g, s.id)).map((s) => s.name).join(", ") } : {}),
      ...Object.fromEntries(p.sessions.map((s) => [s.name, !isInvitedTo(g, s.id) ? "not invited" : g.rsvps.find((r) => r.session_id === s.id)?.status ?? "pending"])),
      rsvp_link: p.rsvpBase + i.h.token,
    })));
    const blob = new Blob(["\ufeff" + Papa.unparse(data)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "guest-list.csv";
    a.click();
  }

  const total = Math.max(guests.length, 1);
  const fc = p.finalCount;
  const overdue = fc.due && !fc.count && fc.due < new Date().toISOString().slice(0, 10);
  const selected = open ? invs.find((i) => i.h.id === open) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex flex-wrap items-baseline gap-x-2"><span className="text-5xl font-semibold tabular-nums">{peopleComing}</span><span className="text-stone-500">of {guests.length} people coming · {invs.length} invitations</span></div>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-stone-100">
            <div className="bg-emerald-500" style={{ width: `${(peopleComing / total) * 100}%` }} />
            <div className="bg-amber-400" style={{ width: `${(peopleWaiting / total) * 100}%` }} />
            <div className="bg-red-400" style={{ width: `${(peopleDeclined / total) * 100}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-stone-100 p-1">
            {FILTERS.map((b) => (
              <button key={b.k} onClick={() => setFilter(b.k)}
                className={`rounded-xl py-2 text-center transition ${filter === b.k ? "bg-white shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>
                <div className="text-xs font-medium">{b.label}</div><div className="text-lg font-semibold tabular-nums">{counts[b.k]}</div>
              </button>
            ))}
          </div>
          <p className="mt-2 text-center text-[11px] text-stone-400">Invitations</p>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-6">
          <div className="flex items-start gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl ${fc.count ? "bg-emerald-50 text-emerald-600" : overdue ? "bg-red-50 text-red-600" : "bg-stone-100"}`}>☷</div>
            <div className="flex-1">
              <div className="font-semibold">Your final guest count</div>
              <div className={`text-sm ${overdue ? "text-red-600" : "text-stone-500"}`}>
                {fc.count ? `Confirmed ${fc.count} on ${fmtDate(fc.at!)}` : fc.due ? `${overdue ? "Was due" : "Due"} ${fmtDate(fc.due)} · ${peopleWaiting} still waiting` : `Set a due date in Settings · ${peopleWaiting} still waiting`}
              </div>
            </div>
            <div className="text-right"><div className="text-3xl font-semibold tabular-nums">{fc.count ?? peopleComing}</div><div className="text-xs text-stone-500">{fc.count ? "confirmed" : "coming"}</div></div>
          </div>
          {canEdit && (fc.count
            ? <Button variant="secondary" disabled={pending} onClick={() => start(() => confirmFinalCount(eventId, null))}>Reopen the count</Button>
            : <button disabled={pending} onClick={() => confirm(`Confirm ${peopleComing} guests as your final count?`) && start(() => confirmFinalCount(eventId, peopleComing))}
                className="rounded-full bg-marigold py-3 font-semibold text-white hover:bg-marigold-dark disabled:opacity-50">Confirm {peopleComing} guests</button>)}
        </section>
      </div>

      {p.top}
      <section className="rounded-3xl border border-stone-200 bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 p-4">
          <Input placeholder="Search invitations, names, emails…" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-48 flex-1 rounded-full" />
          {chosenOnly.length > 0 && (
            <Select value={ev} onChange={(e) => setEv(e.target.value)} className="w-auto rounded-full" aria-label="Filter by event">
              <option value="">All events</option>
              {chosenOnly.map((s) => <option key={s.id} value={s.id}>Invited to {s.name}</option>)}
            </Select>
          )}
          <Button variant="secondary" onClick={exportCsv}>Export</Button>
          {canEdit && <Button onClick={() => setShowAdd((s) => !s)}>{showAdd ? "Close" : "+ Add invitation"}</Button>}
        </div>
        {showAdd && <div className="border-b border-stone-100 bg-stone-50 p-4 sm:p-6">{p.addPanel}</div>}
        {canEdit && chosenOnly.length > 0 && (picked.size > 0 || bulkMsg) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-stone-100 bg-marigold/10 px-4 py-3 text-sm">
            {picked.size > 0 ? (
              <>
                <span className="font-medium">{picked.size} selected</span>
                <Select value={bulkEv || chosenOnly[0].id} onChange={(e) => setBulkEv(e.target.value)} className="w-auto rounded-full" aria-label="Event">
                  {chosenOnly.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
                <Button size="sm" disabled={pending} onClick={() => bulk(true)}>Invite</Button>
                <Button size="sm" variant="secondary" disabled={pending} onClick={() => bulk(false)}>Take off</Button>
                <button className="ml-auto text-xs underline" onClick={() => setPicked(new Set())}>Clear</button>
              </>
            ) : <span className="text-emerald-800">{bulkMsg}</span>}
            {picked.size > 0 && <button className="text-xs underline" onClick={() => setPicked(new Set(rows.map((i) => i.h.id)))}>Select all {rows.length} shown</button>}
          </div>
        )}
        {chosenOnly.length > 0 && rows.length > 0 && (
          <div className="sticky top-0 z-[1] flex items-end border-b border-stone-100 bg-white/95 text-xs text-stone-500 backdrop-blur">
            {showPick && <span className="w-9 shrink-0" />}
            <div className="min-w-0 flex-1 px-5 py-2">
              Invitation
              {p.sessions.some((s) => s.invite_all) && <span className="text-stone-400"> · {p.sessions.filter((s) => s.invite_all).map((s) => s.name).join(", ")}: everyone</span>}
            </div>
            {chosenOnly.map((s) => (
              <div key={s.id} className="w-16 shrink-0 px-1 py-2 text-center sm:w-24" title={s.name}>
                <div className="line-clamp-2 font-medium leading-tight text-stone-700">{s.name}</div>
                <div className="tabular-nums text-[11px] text-stone-400">{invitedCount(s.id)}</div>
              </div>
            ))}
            <span className="w-2 shrink-0" />
          </div>
        )}
        {matrixErr && <p className="border-b border-stone-100 bg-red-50 px-4 py-2 text-sm text-red-700">{matrixErr}</p>}
        <ul className="divide-y divide-stone-100">
          {rows.map((i) => {
            const kind = kindOf(i.h.name, i.people.length);
            return (
              <li key={i.h.id} className="flex items-center">
                {showPick && (
                  <label className="flex w-9 shrink-0 self-stretch items-center justify-end pr-1">
                    <input type="checkbox" checked={picked.has(i.h.id)} onChange={() => { setBulkMsg(null); togglePick(i.h.id); }} aria-label={`Select ${i.h.name}`} />
                  </label>
                )}
                <button onClick={() => setOpen(i.h.id)} className="flex min-w-0 flex-1 items-center gap-3 px-5 py-3.5 text-left hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{i.h.name}</div>
                    <div className="truncate text-sm text-stone-500">
                      {[kind === "family" ? `Family · ${i.people.length}` : KIND_LABEL[kind], plusOneLabel(i), i.h.side && `${i.h.side}'s side`, i.email, i.phone].filter(Boolean).join(" · ")}
                      {!i.email && !i.phone && <span className="text-amber-700"> · no email or phone yet</span>}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${chosenOnly.length > 0 ? "hidden sm:inline" : ""} ${i.status === "coming" ? "bg-emerald-700 text-white" : i.status === "declined" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>
                    {i.status === "coming" ? (i.people.length > 1 ? `${i.coming} of ${i.people.length} coming` : "Coming") : i.status === "declined" ? "Not coming" : "Waiting"}
                  </span>
                  <span className={`text-stone-300 ${chosenOnly.length > 0 ? "hidden sm:inline" : ""}`}>›</span>
                </button>
                {chosenOnly.map((s) => (
                  <label key={s.id} className={`flex w-16 shrink-0 self-stretch items-center justify-center sm:w-24 ${canEdit ? "cursor-pointer hover:bg-stone-50" : ""}`}>
                    <MatrixBox value={cell(i, s.id)} disabled={!canEdit} onChange={() => toggleCell(i, s.id)} label={`${i.h.name} invited to ${s.name}`} />
                  </label>
                ))}
                {chosenOnly.length > 0 && <span className="w-2 shrink-0" />}
              </li>
            );
          })}
        </ul>
        {rows.length === 0 && <p className="py-10 text-center text-sm text-stone-500">{invs.length ? "No invitations match." : "No invitations yet — add your first one above."}</p>}
      </section>

      {p.bottom}
      {selected && <InvitationDrawer {...p} inv={selected} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** A checkbox that shows a dash when only some people on the invitation are invited. */
function MatrixBox({ value, disabled, onChange, label }: { value: boolean | "some"; disabled: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = value === "some"; }, [value]);
  return <input ref={ref} type="checkbox" className="h-4 w-4 accent-stone-900" checked={value === true} disabled={disabled} onChange={onChange} aria-label={label} title={value === "some" ? "Some people on this invitation" : undefined} />;
}

function InvitationDrawer({ eventId, inv, guests, sessions, lastMessage, canEdit, canEditSeating, rsvpBase, inviteBase, tableOf, constraints, onClose }: Props & { inv: Inv; onClose: () => void }) {
  const [, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [newPerson, setNewPerson] = useState("");
  const [newTag, setNewTag] = useState("");
  const [more, setMore] = useState<string | null>(null);
  const h = inv.h;
  const run = (fn: () => Promise<{ ok?: boolean; message?: string } | null | void>) => start(async () => {
    const r = await fn();
    setErr(r && r.ok === false ? r.message ?? "Couldn't save" : null);
  });
  const saveInv = (patch: Parameters<typeof updateInvitation>[2]) => run(() => updateInvitation(eventId, h.id, patch));
  const copy = (k: string, text: string) => { navigator.clipboard.writeText(text); setCopied(k); setTimeout(() => setCopied(null), 1500); };
  const chip = (on: boolean) => `rounded-full border px-2.5 py-0.5 text-xs transition ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`;
  const msgs = lastMessage[inv.contactId ?? ""] ?? {};
  const chosenOnly = sessions.filter((s) => !s.invite_all);
  const everyone = (sid: string) => inv.people.every((g) => isInvitedTo(g, sid));
  const someone = (sid: string) => inv.people.some((g) => isInvitedTo(g, sid));
  const allTags = [...new Set([...SUGGESTED_TAGS, ...h.tags])];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={onClose}>
      <aside className="h-full w-full max-w-lg overflow-y-auto bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-stone-100 bg-white px-5 py-4">
          <div className="min-w-0"><div className="truncate text-lg font-semibold">{h.name}</div><div className="text-xs text-stone-500">{inv.people.length} {inv.people.length === 1 ? "person" : "people"} · {inv.coming} coming</div></div>
          <button onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-lg" aria-label="Close">×</button>
        </header>
        <div className="space-y-6 p-5" key={h.id}>
          {err && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}

          <section className="space-y-3">
            <label className="block text-xs text-stone-500">Name on the invitation
              <Input defaultValue={h.name} disabled={!canEdit} className="font-medium" onBlur={(e) => e.target.value.trim() && e.target.value !== h.name && saveInv({ name: e.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-stone-500">Email<Input type="email" defaultValue={inv.email ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (inv.email ?? "") && saveInv({ email: e.target.value })} /></label>
              <label className="text-xs text-stone-500">Mobile (WhatsApp)<Input type="tel" defaultValue={inv.phone ?? ""} disabled={!canEdit} placeholder="+57 300 123 4567" onBlur={(e) => e.target.value !== (inv.phone ?? "") && saveInv({ phone: e.target.value })} /></label>
            </div>
            <div className="flex flex-wrap gap-1">
              {msgs.email && <Badge tone={msgs.email}>Email · {STATUS_LABELS[msgs.email as MessageStatus]}</Badge>}
              {msgs.whatsapp && <Badge tone={msgs.whatsapp}>WhatsApp · {STATUS_LABELS[msgs.whatsapp as MessageStatus]}</Badge>}
            </div>
          </section>

          {chosenOnly.length > 0 && (
            <section>
              <h3 className="mb-1 text-sm font-semibold">Invited to</h3>
              <p className="mb-2 text-xs text-stone-500">
                {sessions.filter((s) => s.invite_all).map((s) => s.name).join(", ") || "Open events"} {sessions.some((s) => s.invite_all) && "(everyone) ·"} tick the other events for this invitation.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {chosenOnly.map((s) => (
                  <button key={s.id} disabled={!canEdit} onClick={() => run(() => setInvites(eventId, s.id, inv.people.map((g) => g.id), !everyone(s.id)))} className={chip(everyone(s.id))}>
                    {everyone(s.id) ? "✓ " : ""}{s.name}{someone(s.id) && !everyone(s.id) ? " (some)" : ""}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h3 className="mb-2 text-sm font-semibold">People &amp; RSVP</h3>
            <ul className="space-y-3">
              {inv.people.map((g) => (
                <li key={g.id} className="rounded-2xl border border-stone-200 p-3">
                  <div className="flex items-center gap-2">
                    <Input defaultValue={g.first_name} disabled={!canEdit} aria-label="First name" className="min-w-0 flex-1" onBlur={(e) => e.target.value.trim() && e.target.value !== g.first_name && run(() => updateGuest(eventId, { id: g.id, first_name: e.target.value.trim() }))} />
                    <Input defaultValue={g.last_name ?? ""} disabled={!canEdit} aria-label="Last name" placeholder="Last name" className="min-w-0 flex-1" onBlur={(e) => e.target.value !== (g.last_name ?? "") && run(() => updateGuest(eventId, { id: g.id, last_name: e.target.value || null }))} />
                    {canEdit && inv.people.length > 1 && (
                      <button onClick={() => confirm(`Remove ${fullName(g)} from this invitation? You can restore them from “Recently deleted” for 30 days.`) && run(() => deleteGuest(eventId, g.id))} className="shrink-0 rounded-full px-2 text-lg text-stone-400 hover:text-red-600" aria-label={`Remove ${fullName(g)}`}>×</button>
                    )}
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {sessions.filter((s) => isInvitedTo(g, s.id)).map((s) => {
                      const st = g.rsvps.find((r) => r.session_id === s.id)?.status ?? "pending";
                      return (
                        <div key={s.id} className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs text-stone-600">{s.name}</span>
                          <div className="flex gap-1">
                            {(["yes", "no", "pending"] as RsvpStatus[]).map((o) => (
                              <button key={o} disabled={!canEdit} onClick={() => start(() => setRsvp(eventId, g.id, s.id, o))} className={chip(st === o)}>
                                {o === "yes" ? "Coming" : o === "no" ? "Not coming" : "Waiting"}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-stone-500">
                    <label className="flex items-center gap-1"><input type="checkbox" defaultChecked={g.is_child} disabled={!canEdit} onChange={(e) => run(() => updateGuest(eventId, { id: g.id, is_child: e.target.checked }))} /> Child</label>
                    {tableOf[g.id] && <span>Table {tableOf[g.id]}</span>}
                    {inv.people.length > 1 && chosenOnly.filter((s) => someone(s.id)).map((s) => (
                      <label key={s.id} className="flex items-center gap-1">
                        <input type="checkbox" checked={isInvitedTo(g, s.id)} disabled={!canEdit} onChange={(e) => run(() => setInvites(eventId, s.id, [g.id], e.target.checked))} /> {s.name}
                      </label>
                    ))}
                    <button onClick={() => setMore(more === g.id ? null : g.id)} className="underline">{more === g.id ? "Less" : "Allergies, needs, seating…"}</button>
                  </div>
                  {more === g.id && <PersonMore eventId={eventId} g={g} guests={guests} constraints={constraints} canEdit={canEdit} canEditSeating={canEditSeating} run={run} />}
                </li>
              ))}
            </ul>
            {canEdit && (
              <form className="mt-3 flex gap-2" onSubmit={(e) => {
                e.preventDefault();
                const [first, ...last] = newPerson.trim().split(/\s+/);
                if (first) run(async () => { const r = await addPerson(eventId, h.id, { first_name: first, last_name: last.join(" ") || inv.people[0]?.last_name || "" }); if (r?.ok) setNewPerson(""); return r; });
              }}>
                <Input value={newPerson} onChange={(e) => setNewPerson(e.target.value)} placeholder="Add a person to this invitation" className="flex-1" />
                <Button variant="secondary" disabled={!newPerson.trim()}>Add</Button>
              </form>
            )}
          </section>

          <section className="grid gap-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-0.5" defaultChecked={h.max_plus_ones > 0} disabled={!canEdit}
                onChange={(e) => saveInv({ max_plus_ones: e.target.checked ? Math.max(1, h.max_plus_ones) : 0 })} />
              <span><span className="font-medium">Can bring a plus one</span>
                <span className="block text-xs text-stone-500">They add their guest&rsquo;s name when they RSVP. A plus one already added stays on the invitation.</span></span>
            </label>
            <label className="text-xs text-stone-500">Whose side<Input defaultValue={h.side ?? ""} disabled={!canEdit} placeholder="Bride / Groom" onBlur={(e) => e.target.value !== (h.side ?? "") && saveInv({ side: e.target.value })} /></label>
            <div>
              <p className="mb-1 text-xs text-stone-500">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {allTags.map((t) => <button key={t} disabled={!canEdit} onClick={() => saveInv({ tags: h.tags.includes(t) ? h.tags.filter((x) => x !== t) : [...h.tags, t] })} className={chip(h.tags.includes(t))}>{t}</button>)}
                {canEdit && (
                  <form onSubmit={(e) => { e.preventDefault(); if (newTag.trim()) { saveInv({ tags: [...new Set([...h.tags, newTag.trim()])] }); setNewTag(""); } }}>
                    <input value={newTag} onChange={(e) => setNewTag(e.target.value)} placeholder="+ Tag" className="w-20 rounded-full border border-dashed border-stone-300 px-2.5 py-0.5 text-xs outline-none focus:border-stone-500" />
                  </form>
                )}
              </div>
            </div>
            <label className="text-xs text-stone-500">Notes<Textarea defaultValue={h.notes ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (h.notes ?? "") && saveInv({ notes: e.target.value })} placeholder="Only you can see these" /></label>
          </section>

          <section className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
            <Button variant="secondary" onClick={() => copy("invite", inviteBase + h.token)}>{copied === "invite" ? "Copied!" : "Copy invitation link"}</Button>
            <Button variant="secondary" onClick={() => copy("rsvp", rsvpBase + h.token)}>{copied === "rsvp" ? "Copied!" : "Copy RSVP link"}</Button>
            {canEdit && <Button variant="danger" onClick={() => { if (confirm(`Delete the invitation “${h.name}” and everyone on it? You can restore it from “Recently deleted” for 30 days.`)) start(async () => { await deleteInvitation(eventId, h.id); onClose(); }); }}>Delete invitation</Button>}
          </section>
        </div>
      </aside>
    </div>
  );
}

function PersonMore({ eventId, g, guests, constraints, canEdit, canEditSeating, run }: { eventId: string; g: GuestWithContext; guests: GuestWithContext[]; constraints: SeatingConstraintRow[]; canEdit: boolean; canEditSeating: boolean; run: (fn: () => Promise<{ ok?: boolean; message?: string } | null | void>) => void }) {
  const router = useRouter();
  const [apartWith, setApartWith] = useState("");
  const mine = constraints.filter((c) => c.kind === "apart" && (c.guest_a === g.id || c.guest_b === g.id));
  const other = (c: SeatingConstraintRow) => guests.find((x) => x.id === (c.guest_a === g.id ? c.guest_b : c.guest_a));
  const chip = (on: boolean) => `rounded-full border px-2.5 py-0.5 text-xs transition ${on ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 hover:border-stone-500"}`;
  return (
    <div className="mt-3 space-y-3 border-t border-stone-100 pt-3">
      <label className="block text-xs text-stone-500">Allergies or dietary needs<Input defaultValue={g.dietary ?? ""} disabled={!canEdit} onBlur={(e) => e.target.value !== (g.dietary ?? "") && run(() => updateGuest(eventId, { id: g.id, dietary: e.target.value || null }))} /></label>
      <div>
        <p className="mb-1 text-xs text-stone-500">Needs</p>
        <div className="flex flex-wrap gap-1.5">
          {NEEDS.map((n) => <button key={n.id} disabled={!canEdit} onClick={() => run(() => updateGuest(eventId, { id: g.id, needs: g.needs.includes(n.id) ? g.needs.filter((x) => x !== n.id) : [...g.needs, n.id] }))} className={chip(g.needs.includes(n.id))}>{n.label}</button>)}
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs text-stone-500">Keep apart from</p>
        <div className="flex flex-wrap gap-1.5">
          {mine.map((c) => (
            <span key={c.id} className="flex items-center gap-1 rounded-full bg-marigold px-2.5 py-0.5 text-xs text-white">
              {other(c) ? fullName(other(c)!) : "?"}
              {canEditSeating && <button onClick={() => run(() => deleteConstraint(eventId, c.id).then(() => router.refresh()))} aria-label="Remove">×</button>}
            </span>
          ))}
        </div>
        {canEditSeating && (
          <div className="mt-2 flex gap-2">
            <Select value={apartWith} onChange={(e) => setApartWith(e.target.value)}>
              <option value="">Choose a guest…</option>
              {guests.filter((x) => x.id !== g.id).sort((a, b) => fullName(a).localeCompare(fullName(b))).map((x) => <option key={x.id} value={x.id}>{fullName(x)}</option>)}
            </Select>
            <Button variant="secondary" disabled={!apartWith} onClick={() => run(async () => { await addConstraint(eventId, "apart", g.id, apartWith); setApartWith(""); router.refresh(); })}>Add</Button>
          </div>
        )}
      </div>
    </div>
  );
}
