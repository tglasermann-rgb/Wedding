"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Input, Select } from "@/components/ui";
import { createPlan, deletePlan, setPlanEvent } from "./actions";

export interface PlanTab { id: string; name: string; sessionId: string | null }

/**
 * Tabs for the event's floor plans (one per event of the celebration, if wanted) and a form to add one.
 * Only shown once the celebration has more than one event or more than one plan.
 */
export function PlanBar({ eventId, plans, current, sessions, canEdit }: {
  eventId: string;
  plans: PlanTab[];
  current: string;
  sessions: { id: string; name: string; inviteAll: boolean }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const sessionName = (id: string | null) => sessions.find((s) => s.id === id)?.name;
  const cur = plans.find((p) => p.id === current)!;
  const isFirst = plans[0]?.id === current;
  const free = sessions.filter((s) => !plans.some((p) => p.sessionId === s.id));
  const [form, setForm] = useState({ sessionId: free[0]?.id ?? "", name: "", copyFrom: "" });

  const run = (fn: () => Promise<{ ok: boolean; message?: string; id?: string }>, after?: (id?: string) => void) => {
    setError(null);
    start(async () => {
      const r = await fn();
      if (!r.ok) { setError(r.message ?? "Couldn’t save."); return; }
      after?.(r.id);
      router.refresh();
    });
  };

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {plans.map((p) => (
          <Link key={p.id} href={`?plan=${p.id}`} scroll={false}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${p.id === current ? "bg-aubergine text-linen" : "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50"}`}>
            {p.name}
            <span className={`ml-2 text-xs ${p.id === current ? "text-linen/70" : "text-stone-400"}`}>{sessionName(p.sessionId) ?? "Main plan"}</span>
          </Link>
        ))}
        {canEdit && !adding && <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>+ Floor plan for another event</Button>}
      </div>

      {canEdit && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
          <span>This plan is for</span>
          <Select className="!w-auto !py-1 !text-xs" value={cur.sessionId ?? ""} disabled={pending}
            onChange={(e) => run(() => setPlanEvent(eventId, cur.id, e.target.value || null))}>
            <option value="">Main plan (all events)</option>
            {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
          {cur.sessionId && sessions.find((s) => s.id === cur.sessionId && !s.inviteAll) && <span className="text-stone-500">· only guests invited to it are listed</span>}
          {!isFirst && (
            <button className="ml-auto text-red-700 hover:underline" disabled={pending}
              onClick={() => { if (confirm(`Delete the floor plan “${cur.name}” with its tables and seats? Other plans stay as they are.`)) run(() => deletePlan(eventId, cur.id), () => router.replace("?")); }}>
              Delete this plan
            </button>
          )}
        </div>
      )}

      {adding && (
        <form className="flex flex-wrap items-end gap-2 rounded-xl bg-white p-3 ring-1 ring-stone-200"
          onSubmit={(e) => {
            e.preventDefault();
            const sessionId = form.sessionId || null;
            const name = form.name.trim() || sessionName(sessionId) || "Second room";
            run(() => createPlan(eventId, { name, sessionId, copyFrom: form.copyFrom || null }), (id) => { setAdding(false); if (id) router.push(`?plan=${id}`); });
          }}>
          <label className="text-xs text-stone-600">Event
            <Select value={form.sessionId} onChange={(e) => setForm({ ...form, sessionId: e.target.value })}>
              {sessions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value="">Main plan (another room)</option>
            </Select>
          </label>
          <label className="text-xs text-stone-600">Name
            <Input placeholder={sessionName(form.sessionId || null) ?? "Second room"} value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="text-xs text-stone-600">Start from
            <Select value={form.copyFrom} onChange={(e) => setForm({ ...form, copyFrom: e.target.value })}>
              <option value="">An empty room</option>
              {plans.map((p) => <option key={p.id} value={p.id}>A copy of {p.name}’s tables</option>)}
            </Select>
          </label>
          <Button size="sm" type="submit" disabled={pending}>{pending ? "Creating…" : "Create plan"}</Button>
          <Button size="sm" type="button" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
        </form>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
