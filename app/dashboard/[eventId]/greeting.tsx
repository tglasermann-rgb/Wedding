"use client";

import { useEffect, useState } from "react";

function partsFor(d: Date) {
  const h = d.getHours();
  return {
    greeting: h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening",
    date: d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
  };
}

/** Greeting and date in the viewer's own time zone; the server renders the event's zone as a first guess. */
export function Greeting({ name, initialGreeting, initialDate, needs }: { name: string; initialGreeting: string; initialDate: string; needs: number }) {
  const [p, setP] = useState({ greeting: initialGreeting, date: initialDate });
  useEffect(() => {
    const tick = () => setP(partsFor(new Date()));
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, []);
  return (
    <header>
      <p className="text-sm text-stone-500">
        {p.date}
        {needs > 0 && <> · <span className="font-medium text-red-600">{needs} need{needs === 1 ? "s" : ""} you</span></>}
      </p>
      <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">{p.greeting}, {name}</h1>
    </header>
  );
}
