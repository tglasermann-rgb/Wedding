"use client";

import { useState } from "react";
import { ChecklistDemo, GuestsDemo, InviteDemo, RsvpDemo, SeatingDemo, TimelineDemo, WebsiteDemo } from "./demos";

const FEATURES = [
  { id: "site", icon: "🌐", label: "Event website", title: "A website that feels like you", body: "Pick a designer template and colors, add your story, schedule, travel, registry and FAQ. Gorgeous on every phone. Try another template.", Demo: WebsiteDemo },
  { id: "invite", icon: "💬", label: "WhatsApp invites", title: "Invitations they actually open", body: "Every household gets a personal invitation on WhatsApp or email, with one-tap replies and gentle reminders. Tap a reply.", Demo: InviteDemo },
  { id: "rsvp", icon: "💌", label: "Smart RSVPs", title: "RSVPs for the whole family", body: "Each guest answers for each part of the day, picks a meal and answers your own questions. Toggle someone off.", Demo: RsvpDemo },
  { id: "guests", icon: "📋", label: "Guest list", title: "Know who's coming, live", body: "Attending, pending, kids and dietary needs at a glance. Remind the stragglers in one click. Tap the chart.", Demo: GuestsDemo },
  { id: "seating", icon: "🪑", label: "Seating chart", title: "Seat everyone, stress-free", body: "Drag guests to round, square or banquet tables, print the chart and share a live floor plan with your venue. Seat someone.", Demo: SeatingDemo },
  { id: "tasks", icon: "✅", label: "Checklist", title: "Never miss a thing", body: "A planning checklist timed to your date, from booking the venue to the final headcount. Check it all off.", Demo: ChecklistDemo },
  { id: "day", icon: "⏱️", label: "Day-of timeline", title: "Run the day like a pro", body: "A shared run of show that knows what's happening now and what's next. Drag through the day.", Demo: TimelineDemo },
] as const;

export function FeatureExplorer() {
  const [active, setActive] = useState<(typeof FEATURES)[number]["id"]>("site");
  const f = FEATURES.find((x) => x.id === active)!;
  const Demo = f.Demo;

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr] lg:gap-12">
      <div role="tablist" aria-label="Features" className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {FEATURES.map((x, i) => {
          const on = x.id === active;
          return (
            <button
              key={x.id}
              role="tab"
              aria-selected={on}
              onClick={() => setActive(x.id)}
              className={`group flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-left transition lg:py-4 ${on ? "bg-white text-aubergine shadow-xl" : "text-linen/80 hover:bg-white/10 hover:text-linen"}`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl text-lg transition ${on ? "bg-marigold scale-110" : "bg-white/10 group-hover:scale-105"}`}>{x.icon}</span>
              <span className="min-w-0">
                <span className={`block text-[11px] font-semibold uppercase tracking-wider ${on ? "text-marigold-dark" : "text-linen/50"}`}>0{i + 1}</span>
                <span className="block whitespace-nowrap font-display text-base font-semibold lg:text-lg">{x.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="min-w-0">
        <div key={f.id} className="slide-up">
          <h3 className="font-display text-3xl font-bold tracking-tight text-linen md:text-4xl">{f.title}</h3>
          <p className="mt-2 max-w-2xl text-linen/75">{f.body}</p>
          <div className="mt-6 rounded-[28px] bg-linen p-4 text-aubergine sm:p-6">
            <Demo />
          </div>
        </div>
      </div>
    </div>
  );
}
