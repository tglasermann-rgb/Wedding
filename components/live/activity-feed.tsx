"use client";

import { useEffect, useState } from "react";
import { activityEmoji, activityText, timeAgo, type ActivityItem } from "@/lib/activity";
import { useLive } from "./live-provider";

const TONE: Record<string, string> = { yes: "bg-olive/15", no: "bg-blush", maybe: "bg-marigold/20", checkin: "bg-aubergine/10", photo: "bg-marigold/20" };

export function ActivityFeed({ initial }: { initial: ActivityItem[] }) {
  const { fresh } = useLive();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const freshIds = new Set(fresh.map((f) => f.id));
  const items = [...fresh, ...initial.filter((i) => !freshIds.has(i.id))].slice(0, 12);

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6">
      <header className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">Live activity</h2>
        <span className="flex items-center gap-1.5 text-xs font-medium text-olive">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-olive opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-olive" /></span>
          Live
        </span>
      </header>
      {items.length === 0 ? (
        <p className="text-sm text-stone-500">Replies, arrivals and photos will pop up here the moment they happen.</p>
      ) : (
        <ul className="-mx-2 space-y-0.5">
          {items.map((a) => (
            <li key={a.id} className={`flex items-center gap-3 rounded-xl px-2 py-2 text-sm ${freshIds.has(a.id) ? "slide-up bg-marigold/10" : ""}`}>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full ${TONE[a.kind === "rsvp" ? a.status ?? "yes" : a.kind]}`}>{activityEmoji(a)}</span>
              <span className="min-w-0 flex-1 truncate">{activityText(a)}</span>
              <span suppressHydrationWarning className="shrink-0 text-xs text-stone-400">{timeAgo(a.at, now)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
