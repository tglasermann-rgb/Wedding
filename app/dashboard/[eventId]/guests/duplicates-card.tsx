"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { REASON_TEXT, type DupReason } from "@/lib/guests/duplicates";
import { markNotDuplicate, mergeGuests } from "./actions";

export interface DupPerson { id: string; name: string; invitation: string; contact: string | null; status: string; table: string | null; dietary: string | null }
export interface DupView { a: DupPerson; b: DupPerson; reason: DupReason }

const STATUS: Record<string, string> = { yes: "Coming", no: "Not coming", maybe: "Maybe", pending: "No reply" };

/** "Possible duplicates": side by side, keep one (the other is merged into it) or mark them as different people. */
export function DuplicatesCard({ eventId, pairs, canEdit }: { eventId: string; pairs: DupView[]; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; message?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  if (!pairs.length) return msg?.message ? <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg.message}</p> : null;

  const act = (key: string, fn: () => Promise<{ ok?: boolean; message?: string } | null>) => {
    setBusy(key); setMsg(null);
    start(async () => { const r = await fn(); setMsg(r); setBusy(null); });
  };

  const Side = ({ p, other, k }: { p: DupPerson; other: DupPerson; k: string }) => (
    <div className="flex-1 space-y-1 rounded-2xl bg-stone-50 p-3 text-sm">
      <div className="font-semibold">{p.name}</div>
      <div className="text-stone-500">Invitation: {p.invitation}</div>
      <div className="text-stone-500">{p.contact ?? "No email or phone"}</div>
      <div className="text-stone-500">{STATUS[p.status] ?? p.status}{p.table ? ` · ${p.table}` : ""}{p.dietary ? ` · ${p.dietary}` : ""}</div>
      {canEdit && (
        <Button size="sm" variant="secondary" className="mt-2" disabled={!!busy}
          onClick={() => { if (confirm(`Keep ${p.name} and merge ${other.name} into it?\n\nAnswers, events, seats and messages move over and missing details are filled in. You can undo it from Recently deleted.`)) act(k, () => mergeGuests(eventId, p.id, other.id)); }}>
          {busy === k ? "Merging…" : "Keep this one"}
        </Button>
      )}
    </div>
  );

  return (
    <section className="rounded-3xl border border-amber-200 bg-amber-50/60 p-4 sm:p-5">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-left">
        <span><span className="font-semibold">{pairs.length} possible {pairs.length === 1 ? "duplicate" : "duplicates"}</span>
          <span className="ml-2 text-sm text-stone-600">Someone may have been added twice.</span></span>
        <span className="shrink-0 text-sm font-medium text-aubergine">{open ? "Hide" : "Review"}</span>
      </button>
      {open && (
        <ul className="mt-4 space-y-3">
          {pairs.map((d) => {
            const key = `${d.a.id}|${d.b.id}`;
            return (
              <li key={key} className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">{REASON_TEXT[d.reason]}</span>
                  {canEdit && (
                    <button disabled={!!busy} onClick={() => act(`${key}|no`, () => markNotDuplicate(eventId, d.a.id, d.b.id))} className="text-xs text-stone-500 hover:underline">
                      {busy === `${key}|no` ? "Saving…" : "Not a duplicate"}
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Side p={d.a} other={d.b} k={`${key}|a`} />
                  <Side p={d.b} other={d.a} k={`${key}|b`} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {msg?.message && <p className={`mt-3 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.message}</p>}
    </section>
  );
}
