import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { daysUntil, fmtDate, loadConsole, relTime } from "@/lib/admin/data";
import { EVENT_TYPES } from "@/lib/event-types";
import { Icon } from "@/components/icons";
import { EmailTest } from "./email-test";
import { Countdown, Metric, Panel, StatusPill, typeDot } from "@/components/admin/kit";

const REPLY = { yes: ["said yes", "bg-olive"], no: ["can't make it", "bg-stone-400"], maybe: ["said maybe", "bg-marigold"] } as const;

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();
  const [{ events, replies, totals }, { count: newLeads }] = await Promise.all([
    loadConsole(supabase),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);

  const upcoming = events
    .filter((e) => e.status !== "archived" && e.eventDate && daysUntil(e.eventDate) >= 0 && daysUntil(e.eventDate) <= 60)
    .sort((a, b) => (a.eventDate ?? "").localeCompare(b.eventDate ?? ""));

  const attention: { text: string; href: string; tone: "red" | "amber" }[] = [];
  if (newLeads) attention.push({ text: `${newLeads} new request${newLeads > 1 ? "s" : ""} from the website`, href: "/admin/leads?status=new", tone: "red" });
  for (const e of events) {
    if (e.status === "archived") continue;
    if (e.failed) attention.push({ text: `${e.title}: ${e.failed} message${e.failed > 1 ? "s" : ""} failed`, href: `/admin/events/${e.id}`, tone: "red" });
    if (e.guests >= e.limits.max_guests * 0.9) attention.push({ text: `${e.title}: ${e.guests}/${e.limits.max_guests} guests used`, href: `/admin/events/${e.id}`, tone: e.guests >= e.limits.max_guests ? "red" : "amber" });
    if (e.messages >= e.limits.max_messages * 0.9) attention.push({ text: `${e.title}: ${e.messages}/${e.limits.max_messages} messages used`, href: `/admin/events/${e.id}`, tone: "amber" });
    if (e.status === "draft" && e.eventDate && daysUntil(e.eventDate) <= 120 && daysUntil(e.eventDate) >= 0) attention.push({ text: `${e.title} is still a draft, ${daysUntil(e.eventDate)} days out`, href: `/admin/events/${e.id}`, tone: "amber" });
    if (!e.owners.length) attention.push({ text: `${e.title} has no owner account`, href: `/admin/events/${e.id}`, tone: "amber" });
  }

  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/New_York" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const replyRate = totals.guests ? Math.round((events.reduce((a, e) => a + e.replied, 0) / totals.guests) * 100) : 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">{new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">{greeting}.</h1>
          <p className="mt-1 text-stone-500">Here&rsquo;s everything happening across Celebrate.</p>
        </div>
        <div className="flex items-start gap-2">
          <EmailTest />
          <Link href="/admin/events" className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-medium ring-1 ring-stone-200 hover:ring-stone-400">
            All events <Icon name="chevron" width={16} height={16} />
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Metric tone="dark" label="Active events" value={totals.active} sub={`${totals.draft} draft · ${totals.archived} archived`} href="/admin/events?status=active" />
        <Metric label="Guests" value={totals.guests.toLocaleString()} sub={`${replyRate}% have replied`} />
        <Metric tone="marigold" label="Attending" value={totals.attending.toLocaleString()} sub={totals.guests ? `${Math.round((totals.attending / totals.guests) * 100)}% of all guests` : "No guests yet"} />
        <Metric tone={totals.failed30 ? "alert" : "plain"} label="Messages · 30 days" value={totals.sent30.toLocaleString()} sub={totals.failed30 ? `${totals.failed30} failed` : "No failures"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Coming up" href="/admin/events" cta="All events" className="lg:col-span-3">
          {upcoming.length === 0 ? (
            <p className="text-sm text-stone-500">No celebrations in the next 60 days.</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {upcoming.slice(0, 7).map((e) => {
                const pct = e.guests ? Math.round((e.replied / e.guests) * 100) : 0;
                return (
                  <li key={e.id}>
                    <Link href={`/admin/events/${e.id}`} className="flex items-center gap-4 rounded-2xl px-2 py-2 transition hover:bg-stone-50">
                      <Countdown days={daysUntil(e.eventDate!)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{e.title}</p>
                        <p className="truncate text-xs text-stone-500">{EVENT_TYPES[e.type].label} · {fmtDate(e.eventDate, { weekday: "short", month: "short", day: "numeric" })} · {e.attending} attending</p>
                      </div>
                      <div className="hidden w-28 shrink-0 sm:block">
                        <div className="flex justify-between text-[11px] text-stone-500"><span>Replied</span><span className="tabular-nums">{pct}%</span></div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-olive" style={{ width: `${pct}%` }} /></div>
                      </div>
                      <StatusPill status={e.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Needs attention" className="lg:col-span-2">
          {attention.length === 0 ? (
            <p className="text-sm text-stone-500">All clear. Nothing needs you right now. 🎉</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {attention.slice(0, 8).map((a) => (
                <li key={a.text}>
                  <Link href={a.href} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-stone-50">
                    <span className={`size-2 shrink-0 rounded-full ${a.tone === "red" ? "bg-red-500" : "bg-marigold"}`} />
                    <span className="min-w-0 flex-1">{a.text}</span>
                    <Icon name="chevron" width={16} height={16} className="text-stone-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Latest replies" className="lg:col-span-3">
          {replies.length === 0 ? (
            <p className="text-sm text-stone-500">RSVPs from every event will show up here as they arrive.</p>
          ) : (
            <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-stone-200">
              {replies.map((r, i) => (
                <li key={i} className="relative flex items-start gap-3 pl-6 text-sm">
                  <span className={`absolute left-0 top-1 size-[15px] rounded-full ring-4 ring-white ${REPLY[r.status][1]}`} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate"><b>{r.guestName}</b> {REPLY[r.status][0]}</p>
                    <p className="truncate text-xs text-stone-500">
                      <Link href={`/admin/events/${r.eventId}`} className="hover:underline">{r.eventTitle}</Link>
                      {r.channel && <> · via {r.channel === "web" ? "website" : r.channel === "whatsapp" ? "WhatsApp" : r.channel}</>}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-stone-400">{relTime(r.at)}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="By type" className="lg:col-span-2">
          {events.length === 0 ? <p className="text-sm text-stone-500">No events yet.</p> : (
            <ul className="space-y-3">
              {Object.values(EVENT_TYPES).map((t) => {
                const n = events.filter((e) => e.type === t.type).length;
                if (!n) return null;
                return (
                  <li key={t.type} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 text-sm">
                    <span className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${typeDot(t.type)}`} />{t.label}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                    <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-stone-100"><span className="block h-full rounded-full bg-aubergine" style={{ width: `${(n / events.length) * 100}%` }} /></span>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/admin/events/new" className="mt-6 flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-stone-200 py-4 text-sm font-semibold text-stone-500 transition hover:border-marigold hover:text-aubergine">
            <span className="text-lg leading-none">+</span> Create a new event
          </Link>
        </Panel>
      </div>
    </div>
  );
}
