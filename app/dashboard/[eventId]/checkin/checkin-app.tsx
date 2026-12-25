"use client";

import "./checkin.css";
import { useCallback, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { RsvpStatus } from "@/lib/types";
import { tokenFromScan } from "@/lib/pass";
import { Icon } from "@/components/icons";
import { Scanner } from "./scanner";
import { setCheckedIn } from "./actions";
import { QrToggle } from "./qr-toggle";

export interface CheckinMember {
  id: string;
  name: string;
  child: boolean;
  status: RsvpStatus;
  table: string | null;
  meal: string | null;
  dietary: string | null;
  checkedInAt: string | null;
}
export interface CheckinHousehold { id: string; name: string; token: string; members: CheckinMember[] }

const STATUS: Record<RsvpStatus, { label: string; cls: string }> = {
  yes: { label: "Attending", cls: "bg-emerald-50 text-emerald-800" },
  maybe: { label: "Maybe", cls: "bg-amber-50 text-amber-800" },
  pending: { label: "No reply", cls: "bg-stone-100 text-stone-600" },
  no: { label: "Declined", cls: "bg-red-50 text-red-700" },
};

const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Ring({ value, total }: { value: number; total: number }) {
  const r = 34, c = 2 * Math.PI * r, f = total ? Math.min(1, value / total) : 0;
  return (
    <svg viewBox="0 0 80 80" className="size-20 -rotate-90" aria-hidden>
      <circle cx={40} cy={40} r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth={8} />
      <circle cx={40} cy={40} r={r} fill="none" stroke="#f29e38" strokeWidth={8} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} className="transition-all duration-700" />
    </svg>
  );
}

export function CheckinApp({ eventId, eventName, households: initial, canEdit, qr = true, sessionId = null, sessions = [] }: {
  eventId: string; eventName: string; households: CheckinHousehold[]; canEdit: boolean;
  /** The event gives guests QR entry passes; off hides the scanner (check-in by name only). */
  qr?: boolean;
  /** The event of the celebration being checked in; null is the general check-in. */
  sessionId?: string | null;
  /** The celebration's events, when it has more than one. */
  sessions?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const sessionName = sessions.find((x) => x.id === sessionId)?.name ?? null;
  const [households, setHouseholds] = useState(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [flash, setFlash] = useState<{ tone: "ok" | "bad"; text: string; key: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const all = useMemo(() => households.flatMap((h) => h.members.map((m) => ({ ...m, household: h }))), [households]);
  const expected = all.filter((m) => m.status === "yes").length;
  const arrived = all.filter((m) => m.checkedInAt).length;
  const recent = all.filter((m) => m.checkedInAt).sort((a, b) => b.checkedInAt!.localeCompare(a.checkedInAt!)).slice(0, 8);
  const current = households.find((h) => h.id === selected) ?? null;

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (q.length < 2) return [];
    return households.filter((h) => norm(h.name).includes(q) || h.members.some((m) => norm(m.name).includes(q))).slice(0, 8);
  }, [households, query]);

  const buzz = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };
  const show = (tone: "ok" | "bad", text: string) => setFlash({ tone, text, key: Date.now() });

  const onCode = useCallback((raw: string) => {
    const token = tokenFromScan(raw);
    const h = token ? households.find((x) => x.token === token) : null;
    if (!h) { buzz([80, 60, 80]); show("bad", sessionName ? `This code isn’t on the list for ${sessionName}` : "This code isn’t on the guest list"); return; }
    buzz(40);
    setSelected(h.id);
    setQuery("");
    show("ok", h.name);
  }, [households, sessionName]);

  function save(ids: string[], on: boolean) {
    if (!canEdit || !ids.length) return;
    setError(null);
    const before = households;
    const optimistic = on ? new Date().toISOString() : null;
    setHouseholds((hs) => hs.map((h) => ({ ...h, members: h.members.map((m) => (ids.includes(m.id) ? { ...m, checkedInAt: optimistic } : m)) })));
    if (on) buzz(30);
    startTransition(async () => {
      const r = await setCheckedIn(eventId, ids, on, sessionId);
      if (!r.ok) { setHouseholds(before); setError(r.message ?? "Couldn’t save. Check your connection and try again."); return; }
      setHouseholds((hs) => hs.map((h) => ({ ...h, members: h.members.map((m) => (ids.includes(m.id) ? { ...m, checkedInAt: r.at } : m)) })));
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{eventName}</p>
          <h1 className="font-display text-4xl font-bold tracking-tight">Check-in{sessionName ? <span className="text-stone-400"> · {sessionName}</span> : null}</h1>
        </div>
        {sessions.length > 0 && (
          <label className="flex items-center gap-2 text-sm text-stone-600">
            Checking in for
            <select
              value={sessionId ?? ""}
              onChange={(e) => router.push(e.target.value ? `?s=${e.target.value}` : "?")}
              className="rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium text-stone-800 outline-none focus:border-marigold"
            >
              <option value="">Everyone (general)</option>
              {sessions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        )}
        {canEdit && <QrToggle eventId={eventId} enabled={qr} />}
        {!canEdit && <p className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600">View only: ask the host for edit access to check guests in.</p>}
      </header>

      <section className="flex items-center gap-5 rounded-3xl bg-gradient-to-br from-aubergine to-[#4a2f5c] p-5 text-linen shadow-lg shadow-aubergine/20 sm:p-6">
        <div className="relative shrink-0">
          <Ring value={arrived} total={expected} />
          <span className="absolute inset-0 grid place-items-center text-sm font-bold tabular-nums">{expected ? Math.round((arrived / expected) * 100) : 0}%</span>
        </div>
        <div className="min-w-0">
          <p className="font-display text-4xl font-bold tabular-nums sm:text-5xl">{arrived}<span className="text-2xl text-linen/60"> / {expected}</span></p>
          <p className="text-sm text-linen/70">guests have arrived{expected > arrived ? ` · ${expected - arrived} still expected` : ""}</p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          {qr && <div className="relative">
            <Scanner onCode={onCode} paused={!!current} />
            {flash && (
              <div key={flash.key} className={`checkin-flash pointer-events-none absolute inset-x-4 top-4 rounded-2xl px-4 py-3 text-center text-sm font-semibold shadow-lg ${flash.tone === "ok" ? "bg-emerald-500 text-white" : "bg-red-500 text-white"}`}>
                {flash.tone === "ok" ? "✓ " : "✕ "}{flash.text}
              </div>
            )}
          </div>}

          <div className="relative">
            <Icon name="search" width={18} height={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a guest by name"
              aria-label="Search a guest by name"
              className="w-full rounded-2xl border border-stone-200 bg-white py-4 pl-11 pr-4 text-base outline-none focus:border-marigold focus:ring-2 focus:ring-marigold/30"
            />
            {results.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xl">
                {results.map((h) => {
                  const done = h.members.filter((m) => m.checkedInAt).length;
                  return (
                    <li key={h.id}>
                      <button onClick={() => { setSelected(h.id); setQuery(""); }} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-50">
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{h.name}</span>
                          <span className="block truncate text-xs text-stone-500">{h.members.map((m) => m.name.split(" ")[0]).join(", ")}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${done === h.members.length ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>{done}/{h.members.length}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {query.trim().length >= 2 && results.length === 0 && <p className="mt-2 px-2 text-sm text-stone-500">No guest matches “{query}”.</p>}
          </div>
        </div>

        <div className="space-y-4">
          {current ? (
            <HouseholdCard household={current} canEdit={canEdit} pending={pending} onToggle={save} onClose={() => setSelected(null)} />
          ) : (
            <div className="grid min-h-48 place-items-center rounded-3xl border-2 border-dashed border-stone-200 p-6 text-center text-stone-500">
              <p>{qr ? "Scan a code or search a name" : "Search a name"}<br />to see the party and their table.</p>
            </div>
          )}
          {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <section className="rounded-3xl border border-stone-200 bg-white p-5">
            <h2 className="mb-3 font-semibold">Just arrived</h2>
            {recent.length === 0 ? <p className="text-sm text-stone-500">Nobody has checked in yet.</p> : (
              <ul className="space-y-1">
                {recent.map((m) => (
                  <li key={m.id}>
                    <button onClick={() => setSelected(m.household.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm hover:bg-stone-50">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700"><Icon name="check" width={14} height={14} /></span>
                      <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
                      {m.table && <span className="shrink-0 text-xs text-stone-500">{m.table}</span>}
                      <span className="shrink-0 text-xs tabular-nums text-stone-400">{fmtTime(m.checkedInAt!)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function HouseholdCard({ household: h, canEdit, pending, onToggle, onClose }: {
  household: CheckinHousehold; canEdit: boolean; pending: boolean; onToggle: (ids: string[], on: boolean) => void; onClose: () => void;
}) {
  const waiting = h.members.filter((m) => !m.checkedInAt);
  const allIn = waiting.length === 0;
  const tables = [...new Set(h.members.map((m) => m.table).filter(Boolean))];
  return (
    <section className="checkin-pop overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xl">
      <header className={`flex items-start justify-between gap-3 p-5 ${allIn ? "bg-emerald-500 text-white" : "bg-linen"}`}>
        <div className="min-w-0">
          <p className={`text-xs font-semibold uppercase tracking-wider ${allIn ? "text-white/80" : "text-marigold-dark"}`}>{allIn ? "Everyone is in" : `${h.members.length - waiting.length} of ${h.members.length} checked in`}</p>
          <h2 className="mt-1 truncate font-display text-2xl font-bold tracking-tight">{h.name}</h2>
          {tables.length > 0 && <p className={`mt-1 text-lg font-semibold ${allIn ? "" : "text-aubergine"}`}>{tables.join(" & ")}</p>}
        </div>
        <button onClick={onClose} aria-label="Close" className={`grid size-9 shrink-0 place-items-center rounded-full ${allIn ? "bg-white/20" : "bg-white"}`}><Icon name="x" width={18} height={18} /></button>
      </header>
      <ul className="divide-y divide-stone-100">
        {h.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{m.name}{m.child && <span className="ml-2 text-xs font-normal text-stone-500">child</span>}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS[m.status].cls}`}>{STATUS[m.status].label}</span>
                {m.table && <span>{m.table}</span>}
                {m.meal && <span>· {m.meal}</span>}
                {m.dietary && <span className="font-semibold text-red-600">· {m.dietary}</span>}
              </p>
            </div>
            <button
              onClick={() => onToggle([m.id], !m.checkedInAt)}
              disabled={!canEdit || pending}
              aria-pressed={!!m.checkedInAt}
              className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition active:scale-95 disabled:opacity-60 ${m.checkedInAt ? "bg-emerald-100 text-emerald-800" : "bg-aubergine text-linen"}`}
            >
              {m.checkedInAt ? <>✓ {fmtTime(m.checkedInAt)}</> : "Check in"}
            </button>
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="border-t border-stone-100 p-4">
          {allIn ? (
            <button onClick={() => onToggle(h.members.map((m) => m.id), false)} disabled={pending} className="w-full rounded-2xl py-3 text-sm font-semibold text-stone-500 hover:bg-stone-50">Undo check-in</button>
          ) : (
            <button onClick={() => onToggle(waiting.map((m) => m.id), true)} disabled={pending} className="w-full rounded-2xl bg-marigold py-4 text-lg font-bold text-aubergine transition active:scale-[.98] disabled:opacity-60">
              Check in {waiting.length === h.members.length ? "everyone" : `the other ${waiting.length}`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
