"use client";
import "./ringo.css";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadRingo, type RingoState } from "@/app/dashboard/[eventId]/ringo-actions";
import { RingoFace } from "./ringo-face";

const SNOOZE_MS = 2 * 24 * 3600 * 1000;
const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

/** Ringo, the setup guide: a floating ring that says what to fill in next and takes you there. */
export function Ringo({ eventId }: { eventId: string }) {
  const base = `/dashboard/${eventId}`;
  const pathname = usePathname();
  const [state, setState] = useState<RingoState | null>(null);
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [cheer, setCheer] = useState<string | null>(null);
  const [snoozed, setSnoozed] = useState<Record<string, number>>({});
  const keys = useMemo(() => ({ intro: `ringo-intro-${eventId}`, done: `ringo-done-${eventId}`, snooze: `ringo-snooze-${eventId}` }), [eventId]);
  const hidden = pathname.includes("/checkin") || pathname.includes("/print");

  const refresh = useCallback(async () => {
    const s = await loadRingo(eventId);
    if (!s) return;
    setState(s);
    // A step finished since last time: Ringo hops and says so.
    const before = read<string[]>(keys.done, []);
    const now = s.steps.filter((x) => x.done).map((x) => x.id);
    const fresh = s.steps.find((x) => x.done && !before.includes(x.id));
    if (before.length && fresh) { setCheer(`Nice! ${fresh.label} ✓`); setTimeout(() => setCheer(null), 4500); }
    write(keys.done, now);
    // First visit: introduce himself once.
    if (!read(keys.intro, false) && s.todo.length) { setOpen(true); write(keys.intro, true); }
  }, [eventId, keys]);

  useEffect(() => { setSnoozed(read(keys.snooze, {})); }, [keys]);
  useEffect(() => { if (!hidden) void refresh(); }, [pathname, hidden, refresh]);

  if (hidden || !state) return null;
  const nowMs = Date.now();
  const todo = state.todo.filter((s) => !(snoozed[s.id] > nowMs));
  const next = todo[0];
  const later = todo.slice(1, 4);
  const required = todo.filter((s) => !s.optional).length;
  const snooze = (id: string) => { const m = { ...snoozed, [id]: nowMs + SNOOZE_MS }; setSnoozed(m); write(keys.snooze, m); };

  return (
    <div className="no-print fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2 lg:bottom-6 lg:right-6">
      {open && (
        <div role="dialog" aria-label="Ringo, your setup guide" className="ringo-panel w-[min(92vw,360px)] overflow-hidden rounded-3xl bg-white shadow-2xl shadow-aubergine/20 ring-1 ring-stone-200">
          <div className="flex items-start gap-3 bg-gradient-to-br from-aubergine to-[#4a2f5c] p-4 text-linen">
            <div className="shrink-0 rounded-2xl bg-linen/95 p-1"><RingoFace mood={state.mood} size={52} /></div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-marigold">Ringo</p>
              <p className="text-sm leading-snug">{state.greeting}</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="-mr-1 -mt-1 rounded-full p-1 text-linen/70 hover:bg-white/10 hover:text-linen">✕</button>
          </div>

          {state.total > 0 && (
            <div className="px-4 pt-3">
              <div className="flex justify-between text-xs text-stone-500"><span>Setup</span><span className="tabular-nums">{state.done}/{state.total} · {state.pct}%</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-marigold transition-all duration-700" style={{ width: `${state.pct}%` }} /></div>
            </div>
          )}

          <div className="max-h-[50vh] space-y-3 overflow-auto p-4">
            {next ? (
              <div className="rounded-2xl bg-linen p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Next up{next.optional ? " · optional" : ""}</p>
                <p className="mt-1 text-sm text-stone-800">{next.say}</p>
                <div className="mt-3 flex items-center gap-2">
                  <Link href={base + next.path} onClick={() => setOpen(false)} className="rounded-full bg-aubergine px-4 py-1.5 text-sm font-medium text-linen hover:bg-aubergine/90">{next.cta} →</Link>
                  <button onClick={() => snooze(next.id)} className="text-xs text-stone-500 hover:underline">Later</button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-stone-600">Nothing left on my list{state.todo.length ? " for now — I’ll remind you about the rest in a couple of days." : ". 🎉"}</p>
            )}

            {later.length > 0 && (
              <ul className="space-y-1">
                {later.map((s) => (
                  <li key={s.id}>
                    <Link href={base + s.path} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-stone-700 hover:bg-stone-50">
                      <span className="size-4 shrink-0 rounded-full border-2 border-stone-300" />
                      <span className="flex-1">{s.label}{s.optional && <span className="text-stone-400"> · optional</span>}</span>
                      <span className="text-stone-400">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <button onClick={() => setAll((v) => !v)} className="text-xs font-medium text-aubergine hover:underline">{all ? "Hide the checklist" : "See the whole checklist"}</button>
            {all && (
              <ul className="space-y-1 border-t border-stone-100 pt-2">
                {state.steps.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-sm">
                    <span className={`grid size-4 shrink-0 place-items-center rounded-full text-[10px] ${s.done ? "bg-emerald-500 text-white" : "border-2 border-stone-300"}`}>{s.done ? "✓" : ""}</span>
                    {s.done ? <span className="text-stone-400 line-through">{s.label}</span> : <Link href={base + s.path} onClick={() => setOpen(false)} className="text-stone-700 hover:underline">{s.label}</Link>}
                    {s.optional && !s.done && <span className="text-xs text-stone-400">optional</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {cheer && !open && <div className="ringo-panel rounded-2xl bg-aubergine px-4 py-2 text-sm font-medium text-linen shadow-lg">{cheer}</div>}

      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close Ringo" : `Open Ringo, your setup guide${required ? ` — ${required} things to do` : ""}`}
        className={`relative grid size-16 place-items-center rounded-full bg-white shadow-xl shadow-aubergine/20 ring-1 ring-stone-200 transition hover:scale-105 ${cheer ? "ringo-hop" : "ringo-float"}`}
      >
        <RingoFace mood={cheer ? "party" : state.mood} size={50} />
        {required > 0 && !open && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-marigold px-1.5 text-center text-[11px] font-bold leading-5 text-aubergine">{required}</span>
        )}
      </button>
    </div>
  );
}
