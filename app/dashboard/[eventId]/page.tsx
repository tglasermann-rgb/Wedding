import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { AREA_PATHS, AREAS, type Area } from "@/lib/permissions";
import { computeStats, loadGuests, loadSessions } from "@/lib/data";
import { guestStatus } from "@/lib/messaging/audience";
import { daysBetween, dueLabel, fmtTime, liveState, nowIn } from "@/lib/planner";
import type { MessageRow, TaskRow, TimelineItemRow } from "@/lib/types";
import { Icon } from "@/components/icons";
import { loadActivity } from "@/lib/activity";
import { setupSteps } from "@/lib/onboarding";
import { ActivityFeed } from "@/components/live/activity-feed";
import { SetupGuide } from "./setup-guide";
import { Greeting } from "./greeting";
import { safeTimeZone } from "@/lib/timezone";
import { budgetTotals, money, upcomingPayments, type PaymentRow, type VendorRow } from "@/lib/budget";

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

function Card({ title, href, cta, children, className = "", show = true }: { title: string; href?: string; cta?: string; children: React.ReactNode; className?: string; show?: boolean }) {
  if (!show) return null;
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
  const { supabase, event, access, isOwner } = await requireEvent(eventId);
  const base = `/dashboard/${eventId}`;
  // Team members only see what their tabs cover.
  const sees = (a: Area) => access[a] !== "none";
  const allowedHref = (href: string) => AREAS.some((a) => sees(a) && href.startsWith(base + AREA_PATHS[a]));
  const [guests, sessions, { data: msgs }, { data: tasks }, { data: timeline }, { data: seats }, { data: tables }, { data: site }, activity] = await Promise.all([
    loadGuests(supabase, eventId),
    loadSessions(supabase, eventId),
    supabase.from("messages").select("channel,status,sent_at,delivered_at,opened_at,replied_at").eq("event_id", eventId),
    supabase.from("tasks").select("*").eq("event_id", eventId).is("done_at", null).order("due_date", { nullsFirst: false }).limit(200),
    supabase.from("timeline_items").select("*").eq("event_id", eventId).order("start_time"),
    // The main floor plan only: plans for other events (a Shabbat dinner…) would count people twice.
    supabase.from("seat_assignments").select("guest_id, layout:venue_layouts!inner(session_id)").eq("event_id", eventId).is("layout.session_id", null),
    supabase.from("seating_tables").select("capacity, layout:venue_layouts!inner(session_id)").eq("event_id", eventId).is("layout.session_id", null),
    supabase.from("event_sites").select("published").eq("event_id", eventId).maybeSingle(),
    loadActivity(supabase, eventId),
  ]);
  // Money stays private: only members who can see the Budget tab load it.
  const [{ data: budgetRow }, { data: vendorRows }, { data: paymentRows }] = sees("budget") ? await Promise.all([
    supabase.from("event_budgets").select("total,currency").eq("event_id", eventId).maybeSingle(),
    supabase.from("vendors").select("*").eq("event_id", eventId),
    supabase.from("vendor_payments").select("*").eq("event_id", eventId),
  ]) : [{ data: null }, { data: null }, { data: null }];
  const s = computeStats(guests, sessions, (msgs ?? []) as MessageRow[]);
  const now = nowIn(safeTimeZone(event.timezone));
  const days = event.event_date ? daysBetween(now.day, event.event_date) : null;
  const hour = Math.floor(now.minutes / 60);
  const greeting = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const name = event.hosts ?? event.title;

  const attending = guests.filter((g) => guestStatus(g) === "yes");
  const waiting = s.byStatus.pending + s.byStatus.maybe;
  const seated = new Set((seats ?? []).map((x) => x.guest_id));
  const unseatedAttending = attending.filter((g) => !seated.has(g.id)).length;
  const chairs = (tables ?? []).reduce((a, t) => a + t.capacity, 0);
  const openTasks = (tasks ?? []) as TaskRow[];
  const overdueTasks = openTasks.filter((t) => t.due_date && t.due_date < now.day);
  const items = (timeline ?? []) as TimelineItemRow[];
  const live = liveState(items, event.event_date, now);
  const failed = s.messages.reduce((a, m) => a + m.failed, 0);
  const pastDeadline = event.rsvp_deadline && event.rsvp_deadline < now.day;
  const countDue = event.final_count_due && !event.final_count ? daysBetween(now.day, event.final_count_due) : null;

  const vendors = (vendorRows ?? []) as VendorRow[];
  const currency = budgetRow?.currency ?? "USD";
  const money$ = (n: number) => money(n, currency);
  const totals = budgetTotals(budgetRow?.total ?? null, vendors, (paymentRows ?? []) as PaymentRow[]);
  const duePayments = upcomingPayments(vendors, (paymentRows ?? []) as PaymentRow[], now.day);
  const overduePay = duePayments.filter((p) => p.overdue);
  const soonPay = duePayments.filter((p) => !p.overdue && p.days !== null && p.days <= 14);

  const needs: { text: string; href: string; tone?: "red" }[] = [];
  if (overdueTasks.length) needs.push({ text: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? "s" : ""}`, href: `${base}/tasks`, tone: "red" });
  if (overduePay.length) needs.push({ text: `${overduePay.length} vendor payment${overduePay.length > 1 ? "s are" : " is"} overdue`, href: `${base}/budget`, tone: "red" });
  if (soonPay.length) needs.push({ text: `${soonPay.length} vendor payment${soonPay.length > 1 ? "s" : ""} due in the next 2 weeks (${money$(soonPay.reduce((a, p) => a + Number(p.amount), 0))})`, href: `${base}/budget` });
  if (totals.over) needs.push({ text: `Booked vendors are ${money$(totals.booked - (totals.budget ?? 0))} over budget`, href: `${base}/budget`, tone: "red" });
  if (countDue !== null && countDue <= 14) needs.push({ text: countDue < 0 ? `Final head count was due ${-countDue} days ago` : `Final head count due in ${countDue} days`, href: `${base}/guests`, tone: countDue < 0 ? "red" : undefined });
  if (waiting && pastDeadline) needs.push({ text: `${waiting} guests never replied — the RSVP deadline has passed`, href: `${base}/messages`, tone: "red" });
  else if (waiting) needs.push({ text: `${waiting} guests haven't replied yet`, href: `${base}/messages` });
  if (attending.length && unseatedAttending) needs.push({ text: `${unseatedAttending} attending guests don't have a seat`, href: `${base}/seating` });
  if (chairs && chairs < s.byStatus.yes) needs.push({ text: `${s.byStatus.yes - chairs} more chairs needed than tables you've placed`, href: `${base}/seating`, tone: "red" });
  if (s.noContact) needs.push({ text: `${s.noContact} ${s.noContact === 1 ? "invitation has" : "invitations have"} no email or phone`, href: `${base}/guests` });
  if (failed) needs.push({ text: `${failed} messages couldn't be delivered`, href: `${base}/messages`, tone: "red" });
  if (!items.length) needs.push({ text: "Build your day-of timeline", href: `${base}/timeline` });

  const visibleNeeds = needs.filter((n) => allowedHref(n.href));
  const firstVenue = sessions.find((x) => x.venue_name);
  const steps = setupSteps({
    hasDate: !!event.event_date, hasVenue: !!firstVenue, sitePublished: !!site?.published, guests: guests.length,
    messagesSent: (msgs ?? []).length, timelineItems: items.length, tables: tables?.length ?? 0,
    needsSeating: !["brit_milah", "generic"].includes(event.type),
  }, base);
  const dateLine = new Date(now.day + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Greeting name={name} initialGreeting={greeting} initialDate={dateLine} needs={visibleNeeds.length} />

      {isOwner && <SetupGuide steps={steps} name={name} />}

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
          {visibleNeeds.length === 0 ? <p className="text-sm text-stone-500">You&apos;re all caught up. 🎉</p> : (
            <ul className="-mx-2 space-y-1">
              {visibleNeeds.map((n) => (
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

        <Card show={sees("guests")} title="RSVPs" href={`${base}/guests`} cta="Guest list" className="lg:col-span-2">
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
              {s.bySession.map((b) => {
                const invited = b.byStatus.yes + b.byStatus.no + b.byStatus.maybe + b.byStatus.pending;
                return (
                  <div key={b.session.id} className="flex flex-wrap justify-between gap-x-3">
                    <span>{b.session.name}{!b.session.invite_all && <span className="text-stone-400"> · {invited} invited</span>}</span>
                    <span className="tabular-nums">{b.attendingAdults} adults · {b.attendingChildren} kids{b.byStatus.pending + b.byStatus.maybe > 0 && <span className="text-stone-400"> · {b.byStatus.pending + b.byStatus.maybe} waiting</span>}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ActivityFeed initial={activity} />

        <Card show={sees("seating")} title="Seating" href={`${base}/seating`} cta="Floor plan">
          <div className="flex items-baseline gap-2"><span className="text-4xl font-semibold tabular-nums">{attending.length - unseatedAttending}</span><span className="text-stone-500">of {attending.length} attending seated</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full bg-marigold" style={{ width: `${((attending.length - unseatedAttending) / Math.max(attending.length, 1)) * 100}%` }} /></div>
          <p className="mt-3 text-sm text-stone-500">{tables?.length ?? 0} tables · {chairs} chairs{chairs ? ` · ${Math.max(0, chairs - s.byStatus.yes)} spare` : ""}</p>
        </Card>

      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card show={sees("tasks")} title="Tasks" href={`${base}/tasks`} cta="All tasks">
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
        <Card show={sees("budget") && (vendors.length > 0 || totals.budget !== null)} title="Budget" href={`${base}/budget`} cta="Budget & vendors">
          <div className="flex items-baseline gap-2"><span className="text-4xl font-semibold tabular-nums">{money$(totals.paid)}</span><span className="text-stone-500">paid{totals.budget !== null ? ` of ${money$(totals.budget)}` : ""}</span></div>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-stone-100">
            <div className="bg-emerald-500" style={{ width: `${(totals.paid / Math.max(totals.budget ?? 0, totals.booked, 1)) * 100}%` }} />
            <div className={totals.over ? "bg-red-400" : "bg-marigold"} style={{ width: `${(Math.max(0, totals.booked - totals.paid) / Math.max(totals.budget ?? 0, totals.booked, 1)) * 100}%` }} />
          </div>
          <p className="mt-3 text-sm text-stone-500">{money$(totals.booked)} booked · {money$(totals.toPay)} still to pay{duePayments[0]?.due_date ? ` · next due ${duePayments[0].due_date}` : ""}</p>
        </Card>
        <Card show={sees("timeline")} title="Day-of timeline" href={`${base}/timeline`} cta="Timeline" className="lg:col-span-1">
          {items.length === 0 ? <p className="text-sm text-stone-500">Plan the day minute by minute and share it with your vendors.</p> : (
            <ol className="space-y-2">
              {items.filter((i) => (i.day ?? event.event_date) === (event.event_date ?? i.day)).slice(0, 6).map((i) => (
                <li key={i.id} className="flex gap-3 text-sm"><span className="w-16 shrink-0 font-semibold tabular-nums">{fmtTime(i.start_time)}</span><span className="truncate">{i.title}</span></li>
              ))}
            </ol>
          )}
        </Card>
        {s.messages.map((m) => (
          <Card show={sees("messages")} key={m.channel} title={m.channel === "email" ? "Email" : "WhatsApp"} href={`${base}/messages`} cta="Messages">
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
