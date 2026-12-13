"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { restoreFromTrash } from "./actions";

export interface TrashItem { id: string; kind: "guest" | "household" | "merge"; label: string; deletedAt: string; by: string | null; people: number }

const KIND = { guest: "Guest", household: "Invitation", merge: "Merged duplicate" } as const;
const daysLeft = (iso: string) => Math.max(0, 30 - Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

/** Recently deleted guests and invitations, kept 30 days. */
export function TrashCard({ eventId, items, canEdit }: { eventId: string; items: TrashItem[]; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; message?: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  if (!items.length && !msg) return null;

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-4 sm:p-5">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-left">
        <span><span className="font-semibold">Recently deleted</span><span className="ml-2 text-sm text-stone-500">{items.length} · kept for 30 days</span></span>
        <span className="shrink-0 text-sm font-medium text-aubergine">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <ul className="mt-3 divide-y divide-stone-100">
          {items.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{t.label}</div>
                <div className="text-xs text-stone-500">
                  {KIND[t.kind]}{t.kind === "household" ? ` · ${t.people} ${t.people === 1 ? "person" : "people"}` : ""} · {new Date(t.deletedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  {t.by ? ` by ${t.by}` : ""} · {daysLeft(t.deletedAt)} days left
                </div>
              </div>
              {canEdit && (
                <Button size="sm" variant="secondary" disabled={!!busy}
                  onClick={() => { setBusy(t.id); setMsg(null); start(async () => { setMsg(await restoreFromTrash(eventId, t.id)); setBusy(null); }); }}>
                  {busy === t.id ? "Restoring…" : t.kind === "merge" ? "Undo merge" : "Restore"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {msg?.message && <p className={`mt-2 text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.message}</p>}
    </section>
  );
}
