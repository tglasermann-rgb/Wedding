"use client";
import { useEffect, useState, useTransition } from "react";
import { fmtTime, liveState, nowIn, toMinutes } from "@/lib/planner";
import type { TimelineItemRow } from "@/lib/types";
import { Button, Input, Textarea } from "@/components/ui";
import { addSampleDay, deleteTimelineItem, saveTimelineItem } from "./actions";

interface Props { eventId: string; eventDay: string | null; timezone: string; canEdit: boolean; items: TimelineItemRow[]; venues: string[] }

const fmtDay = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

export function TimelineBoard({ eventId, eventDay, timezone, canEdit, items, venues }: Props) {
  const [now, setNow] = useState(() => nowIn(timezone));
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => { const t = setInterval(() => setNow(nowIn(timezone)), 30_000); return () => clearInterval(t); }, [timezone]);

  const live = liveState(items, eventDay, now);
  const days = [...new Set(items.map((i) => i.day ?? eventDay ?? ""))].sort();

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight">The day, minute by minute</h1>
          <p className="text-sm text-stone-500">Now, next and golden hour — live on the day. Times are in {timezone.replace("_", " ")}.</p>
        </div>
        {canEdit && <Button onClick={() => setEditing("new")}>+ Add moment</Button>}
      </div>

      {editing === "new" && <ItemForm eventId={eventId} eventDay={eventDay} venues={venues} onDone={() => setEditing(null)} />}

      {items.length === 0 && editing !== "new" && (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-medium">No timeline yet.</p>
          <p className="mt-1 text-sm text-stone-500">Start from a typical wedding day and adjust the times, or add your own moments.</p>
          {canEdit && <Button className="mt-4" disabled={pending} onClick={() => start(() => addSampleDay(eventId))}>Start from a sample day</Button>}
        </div>
      )}

      {days.map((day) => (
        <section key={day} className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
          {day && <header className="border-b border-stone-100 px-6 py-3 text-sm font-semibold text-stone-600">{fmtDay(day)}{day === now.day && <span className="ml-2 rounded-full bg-marigold px-2 py-0.5 text-xs text-white">Today</span>}</header>}
          <ol className="relative px-4 py-3">
            <span className="absolute top-6 bottom-6 left-[118px] w-px bg-stone-200" />
            {items.filter((i) => (i.day ?? eventDay ?? "") === day).sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time)).map((it) => {
              const isNow = live.current?.item.id === it.id;
              const isNext = live.next?.item.id === it.id;
              const past = day < now.day || (day === now.day && !isNow && toMinutes(it.start_time) < now.minutes);
              if (editing === it.id) return <li key={it.id} className="py-2"><ItemForm eventId={eventId} eventDay={eventDay} venues={venues} item={it} onDone={() => setEditing(null)} /></li>;
              return (
                <li key={it.id} className={`relative grid grid-cols-[90px_28px_1fr] gap-2 rounded-2xl px-2 py-3 ${isNow ? "bg-marigold/15" : ""} ${past ? "opacity-50" : ""}`}>
                  <div className={`pt-0.5 text-right text-sm font-semibold tabular-nums ${isNow ? "text-marigold-dark" : ""}`}>{fmtTime(it.start_time)}</div>
                  <div className="flex justify-center pt-1"><span className={`relative z-10 h-4 w-4 rounded-full border-[3px] bg-white ${isNow ? "border-marigold ring-4 ring-marigold/25" : isNext ? "border-marigold" : "border-stone-300"}`} /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{it.title}</span>
                      {isNow && <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium shadow-sm">Now</span>}
                      {isNext && live.next!.inMinutes <= 120 && <span className="text-sm font-medium text-marigold-dark">in {live.next!.inMinutes} min</span>}
                      {it.end_time && <span className="text-xs text-stone-400">until {fmtTime(it.end_time)}</span>}
                      {canEdit && (
                        <span className="ml-auto flex gap-1">
                          <button className="text-xs text-stone-500 hover:underline" onClick={() => setEditing(it.id)}>Edit</button>
                          <button className="text-xs text-red-700 hover:underline" onClick={() => confirm(`Delete “${it.title}”?`) && start(() => deleteTimelineItem(eventId, it.id))}>Delete</button>
                        </span>
                      )}
                    </div>
                    {isNow && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200"><div className="h-full rounded-full bg-marigold" style={{ width: `${Math.round(live.current!.progress * 100)}%` }} /></div>}
                    {it.notes && <p className="mt-1 text-sm text-stone-600">{it.notes}</p>}
                    {(it.location || it.people) && <p className="mt-1 text-xs text-stone-500">{[it.location, it.people && `Who: ${it.people}`].filter(Boolean).join(" · ")}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

function ItemForm({ eventId, eventDay, venues, item, onDone }: { eventId: string; eventDay: string | null; venues: string[]; item?: TimelineItemRow; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <form className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-4" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const s = (k: string) => String(f.get(k) ?? "").trim() || null;
      start(async () => {
        try {
          await saveTimelineItem(eventId, item?.id ?? null, { day: s("day"), start_time: s("start_time")!, end_time: s("end_time"), title: s("title") ?? "", notes: s("notes"), location: s("location"), people: s("people") });
          onDone();
        } catch (x) { setErr((x as Error).message); }
      });
    }}>
      <Input name="title" required placeholder="What happens — e.g. Family photos" defaultValue={item?.title} autoFocus />
      <div className="grid grid-cols-3 gap-2">
        <label className="text-xs text-stone-500">Day<Input type="date" name="day" defaultValue={item?.day ?? eventDay ?? ""} /></label>
        <label className="text-xs text-stone-500">Starts<Input type="time" name="start_time" required defaultValue={item?.start_time.slice(0, 5)} /></label>
        <label className="text-xs text-stone-500">Ends (optional)<Input type="time" name="end_time" defaultValue={item?.end_time?.slice(0, 5)} /></label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input name="location" placeholder="Where" defaultValue={item?.location ?? ""} list="tl-venues" />
        <Input name="people" placeholder="Who needs to be there" defaultValue={item?.people ?? ""} />
      </div>
      <datalist id="tl-venues">{venues.map((v) => <option key={v} value={v} />)}</datalist>
      <Textarea name="notes" placeholder="Notes for the photographer, planner, family…" defaultValue={item?.notes ?? ""} className="min-h-16" />
      {err && <p className="text-sm text-red-700">{err}</p>}
      <div className="flex gap-2"><Button disabled={pending}>{pending ? "Saving…" : "Save"}</Button><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}
