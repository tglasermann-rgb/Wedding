import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/event-types";
import { Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/brand/logo";
import { EventNav } from "./nav";

export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event } = await requireEvent(eventId);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: event.timezone });
  const { count: overdue } = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("event_id", eventId).is("done_at", null).lt("due_date", today);
  const date = event.event_date ? new Date(event.event_date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <div className="min-h-screen bg-stone-50 lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="no-print sticky top-0 z-30 border-b border-stone-200 bg-stone-50/95 backdrop-blur lg:h-screen lg:border-r lg:border-b-0">
        <div className="flex flex-col gap-3 px-4 py-3 lg:h-full lg:py-6">
          <div className="flex items-center justify-between lg:block">
            <Link href="/dashboard" aria-label="All events"><Logo size={26} /></Link>
            <div className="text-right lg:mt-6 lg:text-left">
              <div className="truncate font-display text-lg font-semibold tracking-tight">{event.hosts ?? event.title}</div>
              <div className="text-xs text-stone-500">{EVENT_TYPES[event.type].label}{date ? ` · ${date}` : ""}</div>
              {event.status !== "active" && <div className="mt-1"><Badge tone={event.status}>{event.status === "draft" ? "Draft — sending is off" : "Archived"}</Badge></div>}
            </div>
          </div>
          <EventNav eventId={event.id} badges={{ "/tasks": overdue ?? 0 }} />
          <a href={`/${event.slug}`} target="_blank" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-stone-600 hover:bg-stone-200/60 lg:mt-auto lg:flex">
            <Icon name="external" width={16} height={16} /> View website
          </a>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
    </div>
  );
}
