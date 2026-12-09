"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { AdminEvent } from "@/lib/admin/data";
import type { EventStatus, EventType } from "@/lib/types";
import { Icon } from "@/components/icons";
import { StatusPill, Usage } from "@/components/admin/kit";

type StatusFilter = "all" | EventStatus;
const STATUSES: StatusFilter[] = ["all", "active", "draft", "archived"];
type Sort = "date" | "created" | "guests";

const daysUntil = (d: string) => Math.round((new Date(d + "T00:00:00Z").getTime() - new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime()) / 864e5);
const fmt = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "No date");

export function EventsList({ events, types, initialStatus, setStatus }: {
  events: AdminEvent[];
  types: { type: EventType; label: string }[];
  initialStatus?: string;
  setStatus: (fd: FormData) => Promise<void>;
}) {
  const [q, setQ] = useState("");
  const [status, setStatusFilter] = useState<StatusFilter>(STATUSES.includes(initialStatus as StatusFilter) ? (initialStatus as StatusFilter) : "all");
  const [type, setType] = useState<EventType | "all">("all");
  const [sort, setSort] = useState<Sort>("date");

  const label = useMemo(() => Object.fromEntries(types.map((t) => [t.type, t.label])) as Record<EventType, string>, [types]);
  const presentTypes = types.filter((t) => events.some((e) => e.type === t.type));

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return events
      .filter((e) => status === "all" || e.status === status)
      .filter((e) => type === "all" || e.type === type)
      .filter((e) => !needle || [e.title, e.slug, e.hosts ?? "", ...e.owners].some((s) => s.toLowerCase().includes(needle)))
      .sort((a, b) =>
        sort === "guests" ? b.guests - a.guests
        : sort === "created" ? b.createdAt.localeCompare(a.createdAt)
        // upcoming first (soonest), then undated, then past (most recent first)
        : rank(a) - rank(b) || (a.eventDate ?? "").localeCompare(b.eventDate ?? "") * (rank(a) === 2 ? -1 : 1));
  }, [events, q, status, type, sort]);

  const count = (s: StatusFilter) => (s === "all" ? events.length : events.filter((e) => e.status === s).length);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-2xl bg-stone-50 px-3 py-2 ring-1 ring-transparent focus-within:ring-marigold">
          <Icon name="search" width={18} height={18} className="text-stone-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, URL, hosts or owner email" className="w-full bg-transparent text-sm outline-none placeholder:text-stone-400" aria-label="Search events" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-stone-400 hover:text-stone-700"><Icon name="x" width={16} height={16} /></button>}
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="rounded-2xl border-0 bg-stone-50 px-3 py-2 text-sm font-medium text-stone-700 outline-none focus:ring-2 focus:ring-marigold">
          <option value="date">Sort: event date</option>
          <option value="created">Sort: newest</option>
          <option value="guests">Sort: most guests</option>
        </select>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {STATUSES.map((s) => (
          <button key={s} type="button" onClick={() => setStatusFilter(s)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium capitalize transition ${status === s ? "bg-aubergine text-linen" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-stone-400"}`}>
            {s} <span className={`ml-1 tabular-nums ${status === s ? "text-marigold" : "text-stone-400"}`}>{count(s)}</span>
          </button>
        ))}
        <span className="mx-1 hidden w-px self-stretch bg-stone-200 sm:block" />
        {presentTypes.length > 1 && (["all", ...presentTypes.map((t) => t.type)] as const).map((t) => (
          <button key={t} type="button" onClick={() => setType(t)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${type === t ? "bg-marigold text-aubergine" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:ring-stone-400"}`}>
            {t === "all" ? "All types" : label[t]}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 p-12 text-center text-sm text-stone-500">
          No events match. {events.length === 0 && <Link href="/admin/events/new" className="font-semibold text-aubergine underline">Create the first one</Link>}
        </div>
      ) : (
        <ul className="grid gap-3">
          {shown.map((e) => {
            const days = e.eventDate ? daysUntil(e.eventDate) : null;
            const att = e.guests ? Math.round((e.attending / e.guests) * 100) : 0;
            return (
              <li key={e.id} className="group rounded-3xl border border-stone-200 bg-white p-4 transition hover:border-stone-300 hover:shadow-lg sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                  <Link href={`/admin/events/${e.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                    <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-none ${days !== null && days >= 0 && days <= 30 ? "bg-marigold text-aubergine" : "bg-linen text-aubergine ring-1 ring-stone-200"}`}>
                      {e.eventDate ? (
                        <span>
                          <span className="block text-[9px] font-semibold uppercase tracking-wider opacity-70">{new Date(e.eventDate + "T12:00:00").toLocaleDateString("en-US", { month: "short" })}</span>
                          <span className="font-display text-lg font-bold tabular-nums">{new Date(e.eventDate + "T12:00:00").getDate()}</span>
                        </span>
                      ) : <span className="text-lg">?</span>}
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-display text-lg font-semibold tracking-tight group-hover:text-aubergine">{e.title}</span>
                        <StatusPill status={e.status} />
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-stone-500">
                        {label[e.type]} · {fmt(e.eventDate)}{days !== null && days >= 0 ? ` · in ${days} day${days === 1 ? "" : "s"}` : days !== null ? " · past" : ""} · /{e.slug}
                      </span>
                      {e.owners.length > 0 && <span className="mt-0.5 block truncate text-xs text-stone-400">{e.owners.join(", ")}</span>}
                    </span>
                  </Link>

                  <div className="grid grid-cols-3 gap-3 text-center lg:w-56">
                    <Stat n={e.guests} l="guests" />
                    <Stat n={e.attending} l="attending" />
                    <Stat n={`${att}%`} l="yes rate" />
                  </div>

                  <div className="grid gap-2 lg:w-44">
                    <Usage label="Guests" used={e.guests} max={e.limits.max_guests} />
                    <Usage label="Messages" used={e.messages} max={e.limits.max_messages} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:w-auto lg:flex-col lg:items-stretch">
                    <Link href={`/dashboard/${e.id}`} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-aubergine px-3.5 py-1.5 text-xs font-semibold text-linen transition hover:bg-stone-800">
                      Open dashboard
                    </Link>
                    <div className="flex gap-2">
                      <a href={`/${e.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-stone-600 ring-1 ring-stone-200 hover:ring-stone-400">
                        Site <Icon name="external" width={12} height={12} />
                      </a>
                      <form action={setStatus}>
                        <input type="hidden" name="id" value={e.id} />
                        {e.status === "active"
                          ? <button name="status" value="archived" className="rounded-full px-3 py-1.5 text-xs font-medium text-stone-600 ring-1 ring-stone-200 hover:ring-stone-400">Archive</button>
                          : <button name="status" value="active" className="rounded-full bg-olive/15 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-olive/25">Activate</button>}
                      </form>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function rank(e: AdminEvent) {
  if (!e.eventDate) return 1;
  return daysUntil(e.eventDate) >= 0 ? 0 : 2;
}

function Stat({ n, l }: { n: number | string; l: string }) {
  return (
    <div className="rounded-2xl bg-stone-50 px-2 py-2">
      <div className="font-display text-lg font-bold tabular-nums">{n}</div>
      <div className="text-[10px] font-medium uppercase tracking-wider text-stone-500">{l}</div>
    </div>
  );
}
