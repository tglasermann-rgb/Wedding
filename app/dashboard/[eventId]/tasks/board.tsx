"use client";
import { useState, useTransition } from "react";
import { daysBetween, dueLabel } from "@/lib/planner";
import type { TaskRow } from "@/lib/types";
import { Button, Input } from "@/components/ui";
import { addChecklist, deleteTask, saveTask, toggleTask } from "./actions";

const today = () => new Date().toLocaleDateString("en-CA");

export function TaskBoard({ eventId, canEdit, tasks }: { eventId: string; canEdit: boolean; tasks: TaskRow[] }) {
  const [pending, start] = useTransition();
  const [showDone, setShowDone] = useState(false);
  const [who, setWho] = useState<string>("");
  const open = tasks.filter((t) => !t.done_at);
  const doneTasks = tasks.filter((t) => t.done_at);
  const people = [...new Set(tasks.map((t) => t.assignee).filter((a): a is string => !!a))].sort();
  const mine = (t: TaskRow) => !who || t.assignee === who;
  const t0 = today();
  const groups: [string, TaskRow[]][] = [
    ["Overdue", open.filter((t) => t.due_date && t.due_date < t0)],
    ["Next 30 days", open.filter((t) => t.due_date && t.due_date >= t0 && daysBetween(t0, t.due_date) <= 30)],
    ["Later", open.filter((t) => t.due_date && daysBetween(t0, t.due_date) > 30)],
    ["No date", open.filter((t) => !t.due_date)],
  ];
  const pct = Math.round((doneTasks.length / Math.max(tasks.length, 1)) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight">Every task, with a name on it</h1>
          <p className="text-sm text-stone-500">{doneTasks.length} of {tasks.length} done</p>
        </div>
        {people.length > 0 && (
          <div className="flex flex-wrap gap-1 rounded-full bg-stone-100 p-1 text-sm">
            {["", ...people].map((p) => <button key={p || "all"} onClick={() => setWho(p)} className={`rounded-full px-3 py-1 ${who === p ? "bg-white shadow-sm" : "text-stone-500"}`}>{p || "Everyone"}</button>)}
          </div>
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-200"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} /></div>

      {canEdit && <NewTask eventId={eventId} people={people} />}

      {tasks.length === 0 && (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-medium">No tasks yet.</p>
          <p className="mt-1 text-sm text-stone-500">Add our recommended checklist — dates are set from your wedding date.</p>
          {canEdit && <Button className="mt-4" disabled={pending} onClick={() => start(() => addChecklist(eventId))}>Add the recommended checklist</Button>}
        </div>
      )}

      {groups.map(([label, list]) => list.filter(mine).length > 0 && (
        <section key={label} className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
          <header className={`border-b border-stone-100 px-5 py-3 text-sm font-semibold ${label === "Overdue" ? "text-red-700" : "text-stone-600"}`}>{label} · {list.filter(mine).length}</header>
          <ul className="divide-y divide-stone-100">{list.filter(mine).map((t) => <TaskItem key={t.id} eventId={eventId} t={t} canEdit={canEdit} />)}</ul>
        </section>
      ))}

      {doneTasks.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
          <button onClick={() => setShowDone((s) => !s)} className="w-full px-5 py-3 text-left text-sm font-semibold text-stone-600">Done · {doneTasks.length} {showDone ? "▴" : "▾"}</button>
          {showDone && <ul className="divide-y divide-stone-100 border-t border-stone-100">{doneTasks.filter(mine).map((t) => <TaskItem key={t.id} eventId={eventId} t={t} canEdit={canEdit} />)}</ul>}
        </section>
      )}
    </div>
  );
}

function TaskItem({ eventId, t, canEdit }: { eventId: string; t: TaskRow; canEdit: boolean }) {
  const [, start] = useTransition();
  const [checked, setChecked] = useState(!!t.done_at);
  const due = dueLabel(t.due_date, today());
  return (
    <li className="group flex items-center gap-3 px-5 py-3">
      <button disabled={!canEdit} aria-label={checked ? "Mark as not done" : "Mark as done"}
        onClick={() => { setChecked(!checked); start(() => toggleTask(eventId, t.id, !checked)); }}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${checked ? "border-emerald-500 bg-emerald-500 text-white" : "border-stone-300 hover:border-emerald-500"}`}>
        {checked && "✓"}
      </button>
      <div className="min-w-0 flex-1">
        <div className={`truncate ${checked ? "text-stone-400 line-through" : ""}`}>{t.title}</div>
        <div className="text-xs text-stone-500">{[t.category, t.assignee].filter(Boolean).join(" · ")}</div>
      </div>
      {!checked && due && <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${due.tone}`}>{due.text}</span>}
      {canEdit && <button className="text-xs text-stone-300 opacity-0 group-hover:opacity-100 hover:text-red-700" onClick={() => confirm(`Delete “${t.title}”?`) && start(() => deleteTask(eventId, t.id))}>✕</button>}
    </li>
  );
}

function NewTask({ eventId, people }: { eventId: string; people: string[] }) {
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap gap-2 rounded-3xl border border-stone-200 bg-white p-3" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const f = new FormData(form);
      const s = (k: string) => String(f.get(k) ?? "").trim() || null;
      start(async () => { await saveTask(eventId, null, { title: s("title") ?? "", due_date: s("due_date"), assignee: s("assignee"), category: null, notes: null }); form.reset(); });
    }}>
      <Input name="title" required placeholder="Add a task…" className="min-w-48 flex-1 rounded-full" />
      <Input name="due_date" type="date" className="w-40 rounded-full" />
      <Input name="assignee" placeholder="Who" list="task-people" className="w-32 rounded-full" />
      <datalist id="task-people">{people.map((p) => <option key={p} value={p} />)}</datalist>
      <Button disabled={pending} className="rounded-full">Add</Button>
    </form>
  );
}
