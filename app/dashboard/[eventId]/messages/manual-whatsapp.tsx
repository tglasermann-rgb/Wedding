"use client";

import { useState, useTransition } from "react";
import { waLink } from "@/lib/messaging/wa-link";
import { markManualSent, prepareManual, type ManualRow } from "./compose-actions";

/** "Send from my WhatsApp": one wa.me link per guest with their personal message pre-filled. */
export function ManualWhatsApp({ eventId, buildForm, count, consent }: {
  eventId: string;
  buildForm: () => FormData;
  count: number;
  consent: boolean;
}) {
  const [rows, setRows] = useState<ManualRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, start] = useTransition();

  function prepare() {
    setError(null);
    start(async () => {
      const r = await prepareManual(eventId, buildForm());
      if (!r.ok) setError(r.message ?? "Something went wrong.");
      else setRows(r.rows ?? []);
    });
  }

  function opened(row: ManualRow) {
    const now = new Date().toISOString();
    setRows((rs) => rs?.map((r) => (r.guestId === row.guestId ? { ...r, sentAt: now } : r)) ?? null);
    void markManualSent(eventId, row.guestId, row.phone, row.text);
  }

  if (!rows) {
    return (
      <div className="mt-4">
        <button type="button" onClick={prepare} disabled={loading || !count || !consent} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#128c7e] px-6 py-3 font-semibold text-white transition hover:bg-[#0e7266] active:scale-[.98] disabled:opacity-40">
          {loading ? "Preparing…" : `Prepare ${count} personal message${count === 1 ? "" : "s"}`}
        </button>
        <p className="mt-2 text-center text-xs text-stone-500">Each one opens your WhatsApp with the message ready. You just tap send.</p>
        {error && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  const done = rows.filter((r) => r.sentAt).length;
  const next = rows.find((r) => !r.sentAt && r.digits);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <p><b className="font-display text-xl tabular-nums">{done}</b> <span className="text-stone-600">of {rows.length} opened</span></p>
        <button type="button" onClick={() => setRows(null)} className="text-xs font-medium text-stone-500 underline hover:text-stone-800">Start over</button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full rounded-full bg-[#25d366] transition-all" style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%` }} />
      </div>
      {next && (
        <a href={waLink(next.digits!, next.text)} target="_blank" rel="noopener noreferrer" onClick={() => opened(next)}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#128c7e] px-6 py-3 font-semibold text-white transition hover:bg-[#0e7266] active:scale-[.98]">
          Next: {next.name} →
        </a>
      )}
      <ul className="max-h-80 divide-y divide-stone-200 overflow-y-auto rounded-xl bg-white ring-1 ring-stone-200">
        {rows.map((r) => (
          <li key={r.guestId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{r.sentAt && <span className="mr-1 text-[#128c7e]">✓</span>}{r.name}</p>
              <p className="truncate text-xs text-stone-500">
                {r.phone}
                {!r.digits && <span className="ml-1 text-red-600">· number looks wrong</span>}
                {r.digits && !r.international && <span className="ml-1 text-amber-700">· add country code (e.g. +1)</span>}
              </p>
            </div>
            {r.digits && (
              <a href={waLink(r.digits, r.text)} target="_blank" rel="noopener noreferrer" onClick={() => opened(r)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${r.sentAt ? "bg-stone-100 text-stone-600 hover:bg-stone-200" : "bg-[#25d366] text-white hover:bg-[#1ebe5a]"}`}>
                {r.sentAt ? "Open again" : "Open WhatsApp"}
              </a>
            )}
          </li>
        ))}
      </ul>
      {done === rows.length && rows.length > 0 && <p className="rounded-lg bg-olive/15 px-3 py-2 text-sm text-emerald-800">All done! Replies come straight to your WhatsApp, and RSVPs show up here as guests answer.</p>}
    </div>
  );
}
