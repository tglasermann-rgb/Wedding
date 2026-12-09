"use client";

import { useState, useTransition } from "react";
import { setPhotosEnabled } from "./actions";

export function AlbumToggle({ eventId, enabled }: { eventId: string; enabled: boolean }) {
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();
  return (
    <button
      role="switch"
      aria-checked={on}
      disabled={pending}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          try { await setPhotosEnabled(eventId, next); } catch { setOn(!next); }
        });
      }}
      className="flex items-center gap-3 rounded-full border border-stone-200 bg-white py-1.5 pl-4 pr-1.5 text-sm font-medium transition disabled:opacity-60"
    >
      {on ? "Accepting photos" : "Uploads paused"}
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-olive" : "bg-stone-300"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
