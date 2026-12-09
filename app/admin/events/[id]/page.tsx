import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { daysUntil, fmtDate, relTime, userEmails } from "@/lib/admin/data";
import { env } from "@/lib/env";
import { EVENT_TYPES } from "@/lib/event-types";
import type { EventRow, MemberRole } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Icon } from "@/components/icons";
import { Input } from "@/components/ui";
import { Metric, Panel, StatusPill, Usage } from "@/components/admin/kit";
import { setEventStatus, updateLimits } from "../../actions";
import { grantEventAccess, revokeEventAccess } from "../../users/actions";

const ROLE_LABEL: Record<MemberRole, string> = { owner: "Owner", editor: "Editor", viewer: "Viewer" };

export default async function AdminEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase } = await requireAdmin();
  const { data: event } = await supabase.from("events").select("*").eq("id", id).maybeSingle<EventRow>();
  if (!event) notFound();

  const [{ count: guestCount }, { data: rsvps }, { data: msgs }, { data: members }, { data: invites }, { data: sessions }, { data: site }, { data: layouts }, { count: openTasks }, emails] = await Promise.all([
    supabase.from("guests").select("id", { count: "exact", head: true }).eq("event_id", id),
    supabase.from("rsvp_responses").select("guest_id, status, responded_at").eq("event_id", id).range(0, 9999),
    supabase.from("messages").select("channel, status").eq("event_id", id).range(0, 49999),
    supabase.from("event_members").select("user_id, role, created_at").eq("event_id", id),
    supabase.from("event_invites").select("email, role, accepted_at").eq("event_id", id).is("accepted_at", null),
    supabase.from("event_sessions").select("name, starts_at, venue_name").eq("event_id", id).order("sort"),
    supabase.from("event_sites").select("published, theme_id, updated_at").eq("event_id", id).maybeSingle(),
    supabase.from("venue_layouts").select("id, name, share_token, share_enabled").eq("event_id", id),
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("event_id", id).is("done_at", null),
    userEmails(),
  ]);

  const guests = guestCount ?? 0;
  // One status per guest across sessions: yes to any part wins, then maybe, then no.
  const seen = new Map<string, Set<string>>();
  let lastReply: string | null = null;
  for (const r of rsvps ?? []) {
    seen.set(r.guest_id, (seen.get(r.guest_id) ?? new Set()).add(r.status));
    if (r.responded_at && (!lastReply || r.responded_at > lastReply)) lastReply = r.responded_at;
  }
  const tally: Record<string, number> = { yes: 0, no: 0, maybe: 0 };
  for (const set of seen.values()) {
    const s = set.has("yes") ? "yes" : set.has("maybe") ? "maybe" : set.has("no") ? "no" : null;
    if (s) tally[s]++;
  }
  const waiting = Math.max(0, guests - tally.yes - tally.no);
  const ch = (c: string) => (msgs ?? []).filter((m) => m.channel === c);
  const failed = (msgs ?? []).filter((m) => m.status === "failed" || m.status === "bounced").length;
  const days = event.event_date ? daysUntil(event.event_date) : null;
  const preset = EVENT_TYPES[event.type];
  const share = (layouts ?? []).find((l) => l.share_enabled);
  const memberIds = new Set((members ?? []).map((m) => m.user_id));
  const candidates = [...emails].filter(([uid, mail]) => mail && !memberIds.has(uid)).sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <div className="space-y-6">
      <Link href="/admin/events" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-aubergine">
        <Icon name="chevron" width={16} height={16} className="rotate-180" /> All events
      </Link>

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-stone-800 to-[#5a3d4f] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60">{preset.label}</span>
              <StatusPill status={event.status} />
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight sm:text-5xl">{event.title}</h1>
            <p className="mt-2 text-white/75">
              {fmtDate(event.event_date, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) ?? "No date yet"}
              {(sessions ?? [])[0]?.venue_name && <> · {(sessions ?? [])[0].venue_name}</>}
            </p>
            <p className="mt-1 text-sm text-white/50">/{event.slug} · created {fmtDate(event.created_at.slice(0, 10))}</p>
          </div>
          {days !== null && (
            <div className="rounded-2xl bg-white/10 px-5 py-3 text-center backdrop-blur">
              <div className="font-display text-4xl font-bold tabular-nums">{Math.abs(days)}</div>
              <div className="text-xs text-white/70">{days >= 0 ? (days === 1 ? "day to go" : "days to go") : "days ago"}</div>
            </div>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={`/dashboard/${event.id}`} className="inline-flex items-center gap-2 rounded-full bg-marigold px-5 py-2.5 text-sm font-semibold text-aubergine transition hover:-translate-y-0.5">
            View as client <Icon name="chevron" width={16} height={16} />
          </Link>
          <a href={`/${event.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-medium backdrop-blur hover:bg-white/20">
            Event website <Icon name="external" width={14} height={14} />
          </a>
          {share && (
            <a href={`/plan/${share.share_token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5 text-sm font-medium backdrop-blur hover:bg-white/20">
              Venue floor plan <Icon name="external" width={14} height={14} />
            </a>
          )}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Metric label="Guests" value={guests} sub={`${Math.round(((tally.yes + tally.no + tally.maybe) / Math.max(guests, 1)) * 100)}% replied`} />
        <Metric tone="marigold" label="Attending" value={tally.yes} sub={`${tally.no} declined · ${waiting} waiting`} />
        <Metric label="Messages" value={(msgs ?? []).length} sub={`${ch("whatsapp").length} WhatsApp · ${ch("email").length} email`} />
        <Metric tone={failed ? "alert" : "plain"} label="Failed" value={failed} sub={lastReply ? `Last reply ${relTime(lastReply)}` : "No replies yet"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Status & limits">
          <div className="space-y-5">
            <form action={setEventStatus} className="flex flex-wrap gap-2">
              <input type="hidden" name="id" value={event.id} />
              {(["active", "draft", "archived"] as const).map((s) => (
                <button key={s} name="status" value={s} disabled={event.status === s}
                  className={`rounded-full px-4 py-2 text-sm font-semibold capitalize transition ${event.status === s ? "bg-aubergine text-linen" : "bg-stone-50 text-stone-600 ring-1 ring-stone-200 hover:ring-stone-400"}`}>
                  {s === "draft" ? "Draft (sending off)" : s}
                </button>
              ))}
            </form>
            <div className="grid gap-3">
              <Usage label="Guests" used={guests} max={event.limits.max_guests} />
              <Usage label="Messages" used={(msgs ?? []).length} max={event.limits.max_messages} />
            </div>
            <ActionForm action={updateLimits} className="grid grid-cols-2 gap-3">
              <input type="hidden" name="id" value={event.id} />
              <label className="block space-y-1"><span className="text-xs font-medium text-stone-600">Max guests</span><Input name="max_guests" type="number" min={1} defaultValue={event.limits.max_guests} /></label>
              <label className="block space-y-1"><span className="text-xs font-medium text-stone-600">Max messages</span><Input name="max_messages" type="number" min={0} defaultValue={event.limits.max_messages} /></label>
              <div className="col-span-2"><SubmitButton variant="secondary" size="sm">Save limits</SubmitButton></div>
            </ActionForm>
          </div>
        </Panel>

        <Panel title="People with access">
          <ul className="divide-y divide-stone-100">
            {(members ?? []).map((m) => (
              <li key={m.user_id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush font-display font-bold uppercase text-aubergine">{(emails.get(m.user_id) || "?")[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{emails.get(m.user_id) || "Unknown user"}</p>
                  <p className="text-xs text-stone-500">{ROLE_LABEL[m.role as MemberRole]} · since {fmtDate(m.created_at.slice(0, 10), { month: "short", day: "numeric", year: "numeric" })}</p>
                </div>
                <form action={revokeEventAccess}>
                  <input type="hidden" name="user_id" value={m.user_id} />
                  <input type="hidden" name="event_id" value={event.id} />
                  <button className="rounded-full px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50" aria-label={`Remove ${emails.get(m.user_id) ?? "user"}`}>Remove</button>
                </form>
              </li>
            ))}
            {(invites ?? []).map((i) => (
              <li key={i.email} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stone-100 text-stone-400">✉</span>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{i.email}</p><p className="text-xs text-stone-500">{ROLE_LABEL[i.role as MemberRole]} · invited, hasn&rsquo;t logged in</p></div>
              </li>
            ))}
            {!(members ?? []).length && !(invites ?? []).length && <li className="py-3 text-sm text-stone-500">Nobody has access yet.</li>}
          </ul>
          {candidates.length > 0 && (
            <form action={grantEventAccess} className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-stone-50 p-3">
              <input type="hidden" name="event_id" value={event.id} />
              <select name="user_id" aria-label="User" className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-sm">
                {candidates.map(([uid, mail]) => <option key={uid} value={uid}>{mail}</option>)}
              </select>
              <select name="role" aria-label="Role" defaultValue="editor" className="rounded-xl border border-stone-200 bg-white px-2 py-1.5 text-sm">
                {(["owner", "editor", "viewer"] as const).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
              </select>
              <button className="rounded-full bg-aubergine px-4 py-1.5 text-sm font-semibold text-linen">Add</button>
            </form>
          )}
          <p className="mt-3 text-xs text-stone-500">New person? Create their login in <Link href="/admin/users" className="underline">Users</Link>.</p>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Replies">
          <div className="flex h-3 overflow-hidden rounded-full bg-stone-100">
            <div className="bg-olive" style={{ width: `${(tally.yes / Math.max(guests, 1)) * 100}%` }} />
            <div className="bg-marigold" style={{ width: `${(waiting / Math.max(guests, 1)) * 100}%` }} />
            <div className="bg-stone-400" style={{ width: `${(tally.no / Math.max(guests, 1)) * 100}%` }} />
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-2xl bg-olive/10 py-2"><dt className="text-xs text-emerald-800">Yes</dt><dd className="font-display text-xl font-bold tabular-nums">{tally.yes}</dd></div>
            <div className="rounded-2xl bg-marigold/15 py-2"><dt className="text-xs text-marigold-dark">Waiting</dt><dd className="font-display text-xl font-bold tabular-nums">{waiting}</dd></div>
            <div className="rounded-2xl bg-stone-100 py-2"><dt className="text-xs text-stone-600">No</dt><dd className="font-display text-xl font-bold tabular-nums">{tally.no}</dd></div>
          </dl>
        </Panel>

        <Panel title="Setup">
          <ul className="space-y-2 text-sm">
            <Check ok={!!event.event_date} label="Date set" />
            <Check ok={(sessions ?? []).some((s) => s.venue_name)} label={`${(sessions ?? []).length} session${(sessions ?? []).length === 1 ? "" : "s"}${(sessions ?? []).some((s) => s.venue_name) ? " with venue" : ", no venue yet"}`} />
            <Check ok={!!site?.published} label={site?.published ? "Website published" : "Website not published"} />
            <Check ok={guests > 0} label={guests ? `${guests} guests added` : "No guests yet"} />
            <Check ok={(msgs ?? []).length > 0} label={(msgs ?? []).length ? "Invitations sent" : "Nothing sent yet"} />
            <Check ok={(openTasks ?? 0) === 0} label={openTasks ? `${openTasks} open tasks` : "All tasks done"} />
          </ul>
        </Panel>

        <Panel title="Details">
          <dl className="space-y-2 text-sm">
            <Row k="Hosts" v={event.hosts ?? "—"} />
            <Row k="Time zone" v={event.timezone} />
            <Row k="RSVP deadline" v={fmtDate(event.rsvp_deadline) ?? "—"} />
            <Row k="Template" v={site?.theme_id ?? "—"} />
            <Row k="Link" v={<a href={`${env.appUrl()}/${event.slug}`} target="_blank" rel="noreferrer" className="truncate underline">/{event.slug}</a>} />
          </dl>
        </Panel>
      </div>
    </div>
  );
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={`grid size-5 shrink-0 place-items-center rounded-full ${ok ? "bg-olive text-white" : "border-2 border-stone-300"}`}>{ok && <Icon name="check" width={12} height={12} strokeWidth={3} />}</span>
      <span className={ok ? "" : "text-stone-500"}>{label}</span>
    </li>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return <div className="flex justify-between gap-4"><dt className="text-stone-500">{k}</dt><dd className="min-w-0 truncate text-right font-medium">{v}</dd></div>;
}
