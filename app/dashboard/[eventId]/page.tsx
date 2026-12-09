import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { computeStats, loadGuests, loadSessions } from "@/lib/data";
import { guestStatus } from "@/lib/messaging/audience";
import { daysBetween, dueLabel, fmtTime, liveState, nowIn } from "@/lib/planner";
import type { MessageRow, TaskRow, TimelineItemRow } from "@/lib/types";
import { Icon } from "@/components/icons";
import { loadActivity } from "@/lib/activity";
import { setupSteps } from "@/lib/onboarding";
import { ActivityFeed } from "@/components/live/activity-feed";
import { SetupGuide } from "./setup-guide";

function Ring({ days, total }: { days: number; total: number }) {
  const r = 52, c = 2 * Math.PI * r;
  const frac = Math.min(1, Math.max(0, 1 - days / total));
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32 -rotate-90">
      <circle cx={60} cy={60} r={r} fill="none" stroke="rgba(255,255,255,.2)" strokeWidth={8} />
      <circle cx={60} cy={60} r={r} fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
    </svg>
  );
}

function Card({ title, href, cta, children, className = "" }: { title: string; href?: string; cta?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-stone-200 bg-white p-6 ${className}`}>
      <header className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>
        {href && <Link href={href} className="flex items-center text-sm font-medium text-marigold-dark hover:underline">{cta ?? "Open"}<Icon name="chevron" width={16} height={16} /></Link>}
      </header>
      {children}
    </section>
  );
}

export default async function Overview({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event } = await requireEvent(eventId);
  const base = `/dashboard/${eventId}`;
  const [guests, sessions, { data: msgs }, { data: tasks }, { data: timeline }, { data: seats }, { data: tables }, { data: site }, activity] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("messages").select("channel,status,sent_at,delivered_at,opened_at,replied_at").eq("event_id", eventId),
    supabase.from("tasks").select("*").eq("event_id", eventId).is("done_at", null).order("due_date", { nullsFirst: false }).limit(200),
    supabase.from("timeline_items").select("*").eq("event_id", eventId).order("start_time"),
    supabase.from("seat_assignments").select("guest_id").eq("event_id", eventId),
    supabase.from("seating_tables").select("capacity").eq("event_id", eventId),
    supabase.from("event_sites").select("published").eq("event_id", eventId).maybeSingle(),
    loadActivity(supabase, eventId),
  ]);
  const s = computeStats(guests, sessions, (msgs ?? []) as MessageRow[]);
  const now = nowIn(event.timezone);
  const days = event.event_date ? daysBetween(now.day, event.event_date) : null;
  const hour = Math.floor(now.minutes / 60);
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = event.hosts ?? event.title;

  const attending = guests.filter((g) => guestStatus(g) === "yes");
  const waiting = s.byStatus.pending + s.byStatus.maybe;
  const seated = new Set((seats ?? []).map((x) => x.guest_id));
  const unseatedAttending = attending.filter((g) => !seated.has(g.id)).length;
  const chairs = (tables ?? []).reduce((a, t) => a + t.capacity, 0);
  const meals = new Map<string, number>();
  for (const g of attending) meals.set(g.meal ?? "No meal yet", (meals.get(g.meal ?? "No meal yet") ?? 0) + 1);
  const mealRows = [...meals].sort((a, b) => (a[0] === "No meal yet" ? 1 : b[0] === "No meal yet" ? -1 : b[1] - a[1]));
  const maxMeal = Math.max(1, ...mealRows.map((m) => m[1]));
  const openTasks = (tasks ?? []) as TaskRow[];
  const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < now.day);
  const items = (timeline ?? []) as TimelineItemRow[];
  const live = liveState(items, event.event_date, now);
  const failed = s.messages.reduce((a, m) => a + m.failed, 0);
  const pastDeadline = event.rsvp_deadline && event.rsvp_deadline < now.day;
  const countDue = event.final_count_due && !event.final_count ? daysBetween(now.day, event.final_count_due) : null;

  const needs: { text: string; href: string; tone?: "red" }[] = [];
  if (overdueTasks.length) needs.push({ text: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? "s" : ""}`, href: `${base}/tasks`, tone: "red" });
  if (countDue !== null && countDue <= 14) needs.push({ text: countDue < 0 ? `Final head count was due ${-countDue} days ago` : `Final head count due in ${countDue} days`, href: `${base}/guests`, tone: countDue < 0 ? "red" : undefined });
  if (waiting && pastDeadline) needs.push({ text: `${waiting} guests never replied — the RSVP deadline has passed`, href: `${base}/messages`, tone: "red" });
  else if (waiting) needs.push({ text: `${waiting} guests haven't replied yet`, href: `${base}/messages` });
  if (attending.length && unseatedAttending) needs.push({ text: `${unseatedAttending} attending guests don't have a seat`, href: `${base}/seating` });
  if (chairs && chairs < s.byStatus.yes) needs.push({ text: `${s.byStatus.yes - chairs} more chairs needed than tables you've placed`, href: `${base}/seating`, tone: "red" });
  const noMeal = attending.filter((g) => !g.meal).length;
  if (event.meal_options?.length && noMeal) needs.push({ text: `${noMeal} attending guests haven't chosen a meal`, href: `${base}/guests` });
  if (s.noContact) needs.push({ text: `${s.noContact} guests have no email or phone`, href: `${base}/guests` });
  if (failed) needs.push({ text: `${failed} messages couldn't be delivered`, href: `${base}/messages`, tone: "red" });
  if (!items.length) needs.push({ text: "Build your day-of timeline", href: `${base}/timeline` });

  const firstVenue = sessions.find((x) => x.venue_name);
  const steps = setupSteps({
    hasDate: !!event.event_date, hasVenue: !!firstVenue, sitePublished: !!site?.published, guests: guests.length,
    messagesSent: (msgs ?? []).length, timelineItems: items.length, tables: tables?.length ?? 0,
    needsSeating: !["brit_milah", "generic"].includes(event.type),
  }, base);
  const dateLine = new Date(now.day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="text-sm text-stone-500">{dateLine}{needs.length > 0 && <> · <span className="font-medium text-red-600">{needs.length} need{needs.length === 1 ? "s" : ""} you</span></>}</p>
        <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">{greeting}, {name}</h1>
      </header>

      <SetupGuide steps={steps} name={name} />

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-stone-800 to-[#5a3d4f] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.2em] text-white/60 uppercase">{days !== null && days < 0 ? "You did it" : "Your big day"}</p>
            <h2 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">{name}</h2>
            <p className="mt-2 text-white/80">
              {event.event_date ? new Date(event.event_date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : <Link href={`${base}/settings`} className="underline">Set your date</Link>}
              {firstVenue && <> · {firstVenue.venue_name}</>}
            </p>
            {live.current || live.next ? (
              <div className="mt-5 inline-flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <span className="text-sm">
                  {live.current ? <>Now: <b>{live.current.item.title}</b></> : null}
                  {live.current && live.next ? " · " : null}
                  {live.next ? <>Next: <b>{live.next.item.title}</b> at {fmtTime(live.next.item.start_time)}</> : null}
                </span>
              </div>
            ) : null}
          </div>
          {days !== null && days >= 0 && (
            <div className="relative">
              <Ring days={days} total={365} />
              <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-4xl font-semibold tabular-nums">{days}</span><span className="text-xs text-white/70">{days === 1 ? "day" : "days"}</span></div>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Needs you" className="lg:col-span-1">
          {needs.length === 0 ? <p className="text-sm text-stone-500">You&apos;re all caught up. 🎉</p> : (
            <ul className="-mx-2 space-y-1">
              {needs.map((n) => (
                <li key={n.text}>
                  <Link href={n.href} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm hover:bg-stone-50">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${n.tone === "red" ? "bg-red-500" : "bg-amber-400"}`} />
                    <span className="flex-1">{n.text}</span>
                    <Icon name="chevron" width={16} height={16} className="text-stone-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="RSVPs" href={`${base}/guests`} cta="Guest list" className="lg:col-span-2">
          <div className="flex items-baseline gap-2"><span className="text-5xl font-semibold tabular-nums">{s.byStatus.yes}</span><span className="text-stone-500">of {s.guests} attending</span></div>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-stone-100">
            <div className="bg-emerald-500" style={{ width: `${(s.byStatus.yes / Math.max(s.guests, 1)) * 100}%` }} />
            <div className="bg-amber-400" style={{ width: `${(waiting / Math.max(s.guests, 1)) * 100}%` }} />
            <div className="bg-red-400" style={{ width: `${(s.byStatus.no / Math.max(s.guests, 1)) * 100}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-emerald-50 px-4 py-3"><div className="text-sm text-emerald-800">Attending</div><div className="text-2xl font-semibold text-emerald-800 tabular-nums">{s.byStatus.yes}</div></div>
            <div className="rounded-2xl bg-amber-50 px-4 py-3"><div className="text-sm text-amber-800">Waiting</div><div className="text-2xl font-semibold text-amber-800 tabular-nums">{waiting}</div></div>
            <div className="rounded-2xl bg-red-50 px-4 py-3"><div className="text-sm text-red-700">Declined</div><div className="text-2xl font-semibold text-red-700 tabular-nums">{s.byStatus.no}</div></div>
          </div>
          {s.bySession.length > 1 && (
            <div className="mt-4 space-y-1 text-sm text-stone-600">
              {s.bySession.map((b) => <div key={b.session.id} className="flex justify-between"><span>{b.session.name}</span><span className="tabular-nums">{b.attendingAdults} adults · {b.attendingChildren} kids</span></div>)}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ActivityFeed initial={activity} />
        <Card title="Meals" href={`${base}/guests`} cta="By guest">
          {mealRows.length === 0 ? <p className="text-sm text-stone-500">Meal choices appear as guests RSVP.</p> : (
            <ul className="space-y-2.5">
              {mealRows.map(([m, n]) => (
                <li key={m} className="grid grid-cols-[100px_1fr_32px] items-center gap-3 text-sm">
                  <span className="truncate">{m}</span>
                  <span className="h-2 rounded-full bg-stone-100"><span className={`block h-2 rounded-full ${m === "No meal yet" ? "bg-stone-300" : "bg-emerald-500"}`} style={{ width: `${(n / maxMeal) * 100}%` }} /></span>
                  <span className="text-right font-semibold tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Seating" href={`${base}/seating`} cta="Floor plan">
          <div className="flex items-baseline gap-2"><span className="text-4xl font-semibold tabular-nums">{attending.length - unseatedAttending}</span><span className="text-stone-500">of {attending.length} attending seated</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full bg-marigold" style={{ width: `${((attending.length - unseatedAttending) / Math.max(attending.length, 1)) * 100}%` }} /></div>
          <p className="mt-3 text-sm text-stone-500">{tables?.length ?? 0} tables · {chairs} chairs{chairs ? ` · ${Math.max(0, chairs - s.byStatus.yes)} spare` : ""}</p>
        </Card>

      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Tasks" href={`${base}/tasks`} cta="All tasks">
          {openTasks.length === 0 ? <p className="text-sm text-stone-500">No open tasks. <Link href={`${base}/tasks`} className="underline">Add the checklist</Link></p> : (
            <ul className="space-y-2">
              {openTasks.slice(0, 5).map((t) => {
                const d = dueLabel(t.due_date, now.day);
                return (
                  <li key={t.id} className="flex items-center gap-2 text-sm">
                    <span className="h-4 w-4 shrink-0 rounded-full border-2 border-stone-300" />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    {d && <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${d.tone}`}>{d.text}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title="Day-of timeline" href={`${base}/timeline`} cta="Timeline" className="lg:col-span-1">
          {items.length === 0 ? <p className="text-sm text-stone-500">Plan the day minute by minute and share it with your vendors.</p> : (
            <ol className="space-y-2">
              {items.filter((i) => (i.day ?? event.event_date) === (event.event_date ?? i.day)).slice(0, 6).map((i) => (
                <li key={i.id} className="flex gap-3 text-sm"><span className="w-16 shrink-0 font-semibold tabular-nums">{fmtTime(i.start_time)}</span><span className="truncate">{i.title}</span></li>
              ))}
            </ol>
          )}
        </Card>
        {s.messages.map((m) => (
          <Card key={m.channel} title={m.channel === "email" ? "Email" : "WhatsApp"} href={`${base}/messages`} cta="Messages">
            {m.total === 0 ? <p className="text-sm text-stone-500">Nothing sent yet.</p> : (
              <div className="space-y-2">
                {([["Sent", m.sent], ["Delivered", m.delivered], [m.channel === "email" ? "Opened" : "Read", m.opened], ["Replied", m.replied], ["Failed", m.failed]] as const).map(([l, n]) => (
                  <div key={l} className="grid grid-cols-[80px_1fr_36px] items-center gap-2 text-sm">
                    <span className="text-stone-600">{l}</span>
                    <span className="h-2 rounded-full bg-stone-100"><span className={`block h-2 rounded-full ${l === "Failed" ? "bg-red-400" : "bg-stone-800"}`} style={{ width: `${(n / Math.max(m.sent, 1)) * 100}%` }} /></span>
                    <span className="text-right tabular-nums">{n}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      {s.dietary.length > 0 && (
        <Card title="Allergies & dietary needs">
          <ul className="columns-1 gap-6 text-sm sm:columns-2 lg:columns-3">{s.dietary.map((d, i) => <li key={i} className="mb-1 break-inside-avoid"><b>{d.name}:</b> {d.value}</li>)}</ul>
        </Card>
      )}
    </div>
  );
}
