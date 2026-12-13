import { Suspense } from "react";
import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/event-types";
import { Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/brand/logo";
import { InstallPrompt } from "@/components/install-prompt";
import { AREA_PATHS, AREAS } from "@/lib/permissions";
import { EventNav } from "./nav";
import { LiveProvider, NotifyToggle } from "@/components/live/live-provider";
import { safeTimeZone } from "@/lib/timezone";
import { Ringo } from "@/components/ringo/ringo";

/** Streams in after the shell so the badge never delays navigation. */
async function OverdueBadge({ eventId }: { eventId: string }) {
  const { supabase, event } = await requireEvent(eventId);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: safeTimeZone(event.timezone) });
  const { count } = await supabase.from("tasks").select("id", { count: "exact", head: true }).eq("event_id", eventId).is("done_at", null).lt("due_date", today);
  return count ? <span className="ml-auto min-w-5 rounded-full bg-marigold px-1.5 text-center text-[11px] font-bold leading-5 text-aubergine">{count}</span> : null;
}

/** Payments past their due date; RLS hides them from members without the Budget tab. */
async function OverduePaymentsBadge({ eventId }: { eventId: string }) {
  const { supabase, event, access } = await requireEvent(eventId);
  if (access.budget === "none") return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: safeTimeZone(event.timezone) });
  const { data } = await supabase.from("vendor_payments").select("id, vendor:vendors!inner(status)").eq("event_id", eventId).is("paid_on", null).lt("due_date", today).neq("vendor.status", "cancelled");
  const count = data?.length ?? 0;
  return count ? <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[11px] font-bold leading-5 text-white">{count}</span> : null;
}

export default async function EventLayout({ children, params }: { children: React.ReactNode; params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { event, access } = await requireEvent(eventId);
  const allowed = AREAS.filter((a) => access[a] !== "none").map((a) => AREA_PATHS[a]);
  const date = event.event_date ? new Date(event.event_date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <LiveProvider eventId={event.id}>
    <div className="min-h-screen bg-stone-50 lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print sticky top-0 z-30 border-b border-stone-200/70 bg-stone-50/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex flex-col gap-3 px-4 py-3 lg:h-full lg:py-6">
          <div className="flex items-center justify-between gap-3 lg:block">
            <Link href="/dashboard" aria-label="All events" className="shrink-0"><Logo size={26} /></Link>
            <div className="min-w-0 text-right lg:mt-6 lg:rounded-2xl lg:bg-gradient-to-br lg:from-aubergine lg:to-[#4a2f5c] lg:p-4 lg:text-left lg:text-linen lg:shadow-lg lg:shadow-aubergine/20">
              <div className="truncate font-display text-base font-semibold tracking-tight lg:text-lg">{event.hosts ?? event.title}</div>
              <div className="truncate text-xs text-stone-500 lg:text-linen/70">{EVENT_TYPES[event.type].label}{date ? ` · ${date}` : ""}</div>
              {event.status !== "active" && <div className="mt-1"><Badge tone={event.status}>{event.status === "draft" ? "Draft — sending is off" : "Archived"}</Badge></div>}
            </div>
          </div>
          <EventNav eventId={event.id} allowed={allowed} badges={{
            "/tasks": <Suspense fallback={null}><OverdueBadge eventId={event.id} /></Suspense>,
            "/budget": <Suspense fallback={null}><OverduePaymentsBadge eventId={event.id} /></Suspense>,
          }} />
          <div className="hidden lg:mt-auto lg:block"><NotifyToggle /></div>
          <a href={`/${event.slug}`} target="_blank" className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-stone-600 hover:bg-stone-200/60 lg:flex">
            <Icon name="external" width={16} height={16} /> View website
          </a>
        </div>
      </aside>
      <main className="min-w-0 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:py-10">
        <InstallPrompt />
        {children}
      </main>
      <Ringo eventId={event.id} />
    </div>
    </LiveProvider>
  );
}
