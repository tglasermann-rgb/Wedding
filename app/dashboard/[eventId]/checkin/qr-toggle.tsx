"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCheckinQr } from "./actions";

/** Hosts choose whether guests get a QR entry pass. Off: no QR on the RSVP page, check-in by name only. */
export function QrToggle({ eventId, enabled }: { eventId: string; enabled: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [pending, start] = useTransition();
  return (
    <button
      role="switch"
      aria-checked={on}
      disabled={pending}
      title={on ? "Guests see a QR entry pass on their RSVP page" : "Guests don't get a QR code; check them in by name"}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          try { await setCheckinQr(eventId, next); router.refresh(); } catch { setOn(!next); }
        });
      }}
      className="flex items-center gap-3 rounded-full border border-stone-200 bg-white py-1.5 pl-4 pr-1.5 text-sm font-medium transition disabled:opacity-60"
    >
      {on ? "QR codes for guests" : "No QR codes"}
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-olive" : "bg-stone-300"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
