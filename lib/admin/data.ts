import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventRow, EventStatus, EventType, MemberRole } from "@/lib/types";

/** One event as the super-admin console sees it. */
export interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  hosts: string | null;
  type: EventType;
  status: EventStatus;
  eventDate: string | null;
  createdAt: string;
  limits: { max_guests: number; max_messages: number };
  guests: number;
  attending: number;
  replied: number;
  messages: number;
  failed: number;
  owners: string[];
}

export interface RecentReply {
  guestName: string;
  eventId: string;
  eventTitle: string;
  status: "yes" | "no" | "maybe";
  channel: string | null;
  at: string;
}

/** user_id → email, via the service-role client (auth.users is not readable with a session). */
export async function userEmails(): Promise<Map<string, string>> {
  try {
    const { data } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
    return new Map((data?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  } catch {
    return new Map();
  }
}

/** PostgREST caps responses at 1000 rows: page through a whole table. */
async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<{ data: T[] }> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await page(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000 || from > 200_000) return { data: out };
  }
}

/**
 * Everything the console needs, in one parallel round. Runs with the admin's own
 * session: RLS (is_event_member / is_platform_admin) lets platform admins read all rows.
 */
export async function loadConsole(supabase: SupabaseClient) {
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const [{ data: events }, { data: guests }, { data: rsvps }, { data: msgs }, { data: members }, { data: recent }, emails] = await Promise.all([
    supabase.from("events").select("*").order("created_at", { ascending: false }),
    all<{ id: string; event_id: string }>((a, b) => supabase.from("guests").select("id, event_id").range(a, b)),
    all<{ guest_id: string; event_id: string; status: string }>((a, b) => supabase.from("rsvp_responses").select("guest_id, event_id, status").range(a, b)),
    all<{ event_id: string; status: string; queued_at: string }>((a, b) => supabase.from("messages").select("event_id, status, queued_at").range(a, b)),
    supabase.from("event_members").select("event_id, user_id, role"),
    supabase
      .from("rsvp_responses")
      .select("guest_id, event_id, status, channel, responded_at, guest:guests(first_name, last_name), event:events(title)")
      .not("responded_at", "is", null)
      .neq("status", "pending")
      .order("responded_at", { ascending: false })
      .limit(60),
    userEmails(),
  ]);

  const by = <T extends { event_id: string }>(rows: T[] | null) => {
    const m = new Map<string, T[]>();
    for (const r of rows ?? []) m.set(r.event_id, [...(m.get(r.event_id) ?? []), r]);
    return m;
  };
  const guestsBy = by(guests);
  const rsvpBy = by(rsvps);
  const msgBy = by(msgs);
  const membersBy = by(members as { event_id: string; user_id: string; role: MemberRole }[] | null);

  const list: AdminEvent[] = ((events ?? []) as EventRow[]).map((e) => {
    const rs = rsvpBy.get(e.id) ?? [];
    const yes = new Set(rs.filter((r) => r.status === "yes").map((r) => r.guest_id));
    const replied = new Set(rs.filter((r) => r.status !== "pending").map((r) => r.guest_id));
    const ms = msgBy.get(e.id) ?? [];
    return {
      id: e.id, slug: e.slug, title: e.title, hosts: e.hosts, type: e.type, status: e.status,
      eventDate: e.event_date, createdAt: e.created_at, limits: e.limits,
      guests: guestsBy.get(e.id)?.length ?? 0,
      attending: yes.size,
      replied: replied.size,
      messages: ms.length,
      failed: ms.filter((m) => m.status === "failed" || m.status === "bounced").length,
      owners: (membersBy.get(e.id) ?? []).filter((m) => m.role === "owner").map((m) => emails.get(m.user_id) ?? "").filter(Boolean),
    };
  });

  const recentMsgs = (msgs ?? []).filter((m) => m.queued_at >= since);
  const seen = new Set<string>();
  const replies: RecentReply[] = [];
  for (const r of (recent ?? []) as unknown as { guest_id: string; event_id: string; status: RecentReply["status"]; channel: string | null; responded_at: string; guest: { first_name: string; last_name: string | null } | null; event: { title: string } | null }[]) {
    if (seen.has(r.guest_id)) continue; // one row per guest, not per session
    seen.add(r.guest_id);
    replies.push({
      guestName: [r.guest?.first_name, r.guest?.last_name].filter(Boolean).join(" ") || "A guest",
      eventId: r.event_id, eventTitle: r.event?.title ?? "Event", status: r.status, channel: r.channel, at: r.responded_at,
    });
    if (replies.length >= 10) break;
  }

  return {
    events: list,
    replies,
    totals: {
      active: list.filter((e) => e.status === "active").length,
      draft: list.filter((e) => e.status === "draft").length,
      archived: list.filter((e) => e.status === "archived").length,
      guests: list.reduce((a, e) => a + e.guests, 0),
      attending: list.reduce((a, e) => a + e.attending, 0),
      sent30: recentMsgs.filter((m) => !["queued", "sending", "skipped"].includes(m.status)).length,
      failed30: recentMsgs.filter((m) => m.status === "failed" || m.status === "bounced").length,
    },
  };
}

/** Whole days from today (UTC date) to an ISO date; negative when past. */
export function daysUntil(date: string) {
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z").getTime();
  return Math.round((new Date(date + "T00:00:00Z").getTime() - today) / 864e5);
}

export function relTime(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const fmtDate = (d: string | null, opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", opts) : null;
