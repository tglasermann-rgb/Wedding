import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { changeLines, describe, show, who, type AuditRow } from "@/lib/audit";
import { timeAgo } from "@/lib/activity";

const PAGE = 100;

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ event?: string; who?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const { supabase } = await requireAdmin();

  let q = supabase.from("audit_log").select("*").order("at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  if (sp.event) q = q.eq("event_id", sp.event);
  if (sp.who === "guest" || sp.who === "system") q = q.eq("actor_kind", sp.who);
  else if (sp.who) q = q.eq("actor_email", sp.who);
  const [{ data }, { data: events }, { data: people }] = await Promise.all([
    q,
    supabase.from("events").select("id, title").order("created_at", { ascending: false }),
    supabase.from("audit_log").select("actor_email").not("actor_email", "is", null).order("at", { ascending: false }).limit(2000),
  ]);
  const rows = (data ?? []) as AuditRow[];
  const more = rows.length > PAGE;
  const shown = rows.slice(0, PAGE);
  const titles = new Map((events ?? []).map((e) => [e.id as string, e.title as string]));
  const emails = [...new Set((people ?? []).map((p) => p.actor_email as string))].sort();
  const link = (p: number) => `/admin/activity?${new URLSearchParams({ ...(sp.event ? { event: sp.event } : {}), ...(sp.who ? { who: sp.who } : {}), page: String(p) })}`;

  // Group by day, in the viewer-neutral UTC calendar.
  const days: [string, AuditRow[]][] = [];
  for (const r of shown) {
    const d = new Date(r.at).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
    if (days.at(-1)?.[0] === d) days.at(-1)![1].push(r); else days.push([d, [r]]);
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight">Activity</h1>
        <p className="mt-1 text-stone-500">Every change to an event’s guests, seating, tasks, website and settings, with who made it.</p>
      </header>

      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-stone-500">Event</span>
          <select name="event" defaultValue={sp.event ?? ""} className="rounded-lg border border-stone-300 bg-white px-3 py-2">
            <option value="">All events</option>
            {(events ?? []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-stone-500">Who</span>
          <select name="who" defaultValue={sp.who ?? ""} className="rounded-lg border border-stone-300 bg-white px-3 py-2">
            <option value="">Everyone</option>
            {emails.map((e) => <option key={e} value={e}>{e}</option>)}
            <option value="guest">Guests (RSVP page)</option>
            <option value="system">Celebrate (system)</option>
          </select>
        </label>
        <button className="rounded-full bg-aubergine px-4 py-2 font-semibold text-linen">Filter</button>
        {(sp.event || sp.who) && <Link href="/admin/activity" className="py-2 text-stone-500 underline">Clear</Link>}
      </form>

      {shown.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-stone-200 px-6 py-16 text-center">
          <p className="text-4xl">🕰️</p>
          <p className="mt-3 font-display text-xl font-bold">Nothing yet</p>
          <p className="mt-1 text-stone-500">Changes show up here as soon as someone edits an event.</p>
        </div>
      ) : days.map(([day, items]) => (
        <section key={day}>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-stone-400">{day}</h2>
          <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
            {items.map((r) => {
              const lines = changeLines(r);
              const removed = r.op === "delete" && r.changes ? Object.entries(r.changes).filter(([k, v]) => !/(^id|_id|token)$/.test(k) && v !== null && v !== "" && !(Array.isArray(v) && !v.length)) : [];
              return (
                <li key={r.id} className="px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold">{who(r)}</span>
                    <span className={r.op === "delete" ? "text-red-700" : "text-stone-700"}>{describe(r)}</span>
                    <span className="ml-auto shrink-0 text-xs text-stone-400" title={new Date(r.at).toISOString()}>
                      {new Date(r.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" })} UTC · {timeAgo(r.at)}
                    </span>
                  </div>
                  {r.event_id && !sp.event && (
                    <Link href={`/admin/activity?event=${r.event_id}`} className="text-xs text-stone-400 hover:text-aubergine">{titles.get(r.event_id) ?? "Deleted event"}</Link>
                  )}
                  {lines.length > 0 && (
                    <ul className="mt-1.5 space-y-0.5 text-xs text-stone-500">
                      {lines.map((l) => <li key={l.field}><span className="font-medium text-stone-600">{l.field}:</span> <s className="text-stone-400">{l.from}</s> → {l.to}</li>)}
                    </ul>
                  )}
                  {removed.length > 0 && (
                    <details className="mt-1 text-xs text-stone-500">
                      <summary className="cursor-pointer">What was deleted</summary>
                      <ul className="mt-1 space-y-0.5">{removed.map(([k, v]) => <li key={k}><span className="font-medium text-stone-600">{k.replace(/_/g, " ")}:</span> {show(v)}</li>)}</ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {(page > 1 || more) && (
        <nav className="flex justify-between text-sm">
          {page > 1 ? <Link href={link(page - 1)} className="underline">← Newer</Link> : <span />}
          {more && <Link href={link(page + 1)} className="underline">Older →</Link>}
        </nav>
      )}
    </div>
  );
}
