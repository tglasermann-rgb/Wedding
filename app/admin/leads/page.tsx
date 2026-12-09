import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { EVENT_TYPES } from "@/lib/event-types";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadRow, type LeadStatus } from "@/lib/leads";
import type { EventType } from "@/lib/types";
import { LeadCard } from "./lead-card";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("leads").select("*").order("created_at", { ascending: false }).limit(500);
  const all = (data ?? []) as LeadRow[];
  const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, all.filter((l) => l.status === s).length])) as Record<LeadStatus, number>;
  const filter = LEAD_STATUSES.includes(status as LeadStatus) ? (status as LeadStatus) : null;
  const shown = filter ? all.filter((l) => l.status === filter) : all;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight">Leads</h1>
        <p className="mt-1 text-stone-500">Requests from the “Create your page” form on the homepage.</p>
      </header>

      <nav className="flex flex-wrap gap-2 text-sm">
        <Chip href="/admin/leads" active={!filter} label="All" n={all.length} />
        {LEAD_STATUSES.map((s) => <Chip key={s} href={`/admin/leads?status=${s}`} active={filter === s} label={LEAD_STATUS_LABELS[s]} n={counts[s]} />)}
      </nav>

      {shown.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-200 px-6 py-16 text-center">
          <p className="text-4xl">📬</p>
          <p className="mt-3 font-display text-xl font-bold">{filter ? `No ${LEAD_STATUS_LABELS[filter].toLowerCase()} leads` : "No requests yet"}</p>
          <p className="mt-1 text-stone-500">They’ll show up here as soon as someone fills in the form at <Link href="/start" className="underline">/start</Link>.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((l) => (
            <LeadCard key={l.id} lead={l} typeLabel={l.event_type ? EVENT_TYPES[l.event_type as EventType]?.label ?? l.event_type : null} />
          ))}
        </div>
      )}
    </div>
  );
}

function Chip({ href, active, label, n }: { href: string; active: boolean; label: string; n: number }) {
  return (
    <Link href={href} className={`rounded-full px-3.5 py-1.5 font-medium transition ${active ? "bg-aubergine text-linen" : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100"}`}>
      {label} <span className={active ? "text-marigold" : "text-stone-400"}>{n}</span>
    </Link>
  );
}
