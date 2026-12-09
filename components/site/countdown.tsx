"use client";
import { useEffect, useState } from "react";

export function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = now === null ? 0 : Math.max(0, new Date(target).getTime() - now);
  const parts = [
    [Math.floor(diff / 86_400_000), "Days"], [Math.floor(diff / 3_600_000) % 24, "Hours"],
    [Math.floor(diff / 60_000) % 60, "Minutes"], [Math.floor(diff / 1000) % 60, "Seconds"],
  ] as const;
  return (
    <div className="cd" style={{ opacity: now === null ? 0 : 1, transition: "opacity .6s" }}>
      {parts.map(([n, l]) => (
        <div key={l} className="cd-u">
          <div className="cd-n">{String(n).padStart(2, "0")}</div>
          <div className="cd-l">{l}</div>
        </div>
      ))}
    </div>
  );
}
