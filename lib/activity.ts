import type { SupabaseClient } from "@supabase/supabase-js";
import type { RsvpStatus } from "./types";

export type ActivityKind = "rsvp" | "checkin" | "photo";
export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  at: string;
  name: string;
  status?: RsvpStatus;
  channel?: string | null;
  /** For a check-in at one event of the celebration: its name. */
  where?: string;
}

const RANK: Record<RsvpStatus, number> = { yes: 3, maybe: 2, no: 1, pending: 0 };
export const fullName = (g: { first_name: string; last_name: string | null } | null | undefined) =>
  g ? [g.first_name, g.last_name].filter(Boolean).join(" ") : "A guest";

/** Collapses per-session RSVP rows into one line per guest (best status, latest time). */
export function collapseRsvps(rows: { guest_id: string; status: RsvpStatus; channel: string | null; responded_at: string; name: string }[]): ActivityItem[] {
  const byGuest = new Map<string, ActivityItem>();
  for (const r of rows) {
    const cur = byGuest.get(r.guest_id);
    if (!cur) byGuest.set(r.guest_id, { id: `rsvp-${r.guest_id}`, kind: "rsvp", at: r.responded_at, name: r.name, status: r.status, channel: r.channel });
    else {
      if (RANK[r.status] > RANK[cur.status!]) cur.status = r.status;
      if (r.responded_at > cur.at) cur.at = r.responded_at;
    }
  }
  return [...byGuest.values()];
}

export function activityText(a: ActivityItem) {
  if (a.kind === "checkin") return `${a.name} arrived${a.where ? ` at ${a.where}` : ""}`;
  if (a.kind === "photo") return `${a.name} shared a photo`;
  return a.status === "yes" ? `${a.name} is coming` : a.status === "no" ? `${a.name} can't make it` : a.status === "maybe" ? `${a.name} said maybe` : `${a.name} replied`;
}

export const activityEmoji = (a: ActivityItem) =>
  a.kind === "checkin" ? "👋" : a.kind === "photo" ? "📸" : a.status === "yes" ? "🎉" : a.status === "no" ? "💌" : "🤔";

/** Recent activity for the overview feed. */
export async function loadActivity(sb: SupabaseClient, eventId: string, limit = 12): Promise<ActivityItem[]> {
  const [{ data: rsvps }, { data: checkins }, { data: photos }, { data: sessionCheckins }] = await Promise.all([
    sb.from("rsvp_responses").select("guest_id,status,channel,responded_at,guest:guests(first_name,last_name)")
      .eq("event_id", eventId).not("responded_at", "is", null).neq("status", "pending").order("responded_at", { ascending: false }).limit(limit * 3),
    sb.from("guests").select("id,first_name,last_name,checked_in_at").eq("event_id", eventId).not("checked_in_at", "is", null).order("checked_in_at", { ascending: false }).limit(limit),
    sb.from("photos").select("id,uploader_name,created_at").eq("event_id", eventId).eq("hidden", false).order("created_at", { ascending: false }).limit(5),
    sb.from("session_checkins").select("guest_id,session_id,checked_in_at,guest:guests(first_name,last_name),session:event_sessions(name)")
      .eq("event_id", eventId).order("checked_in_at", { ascending: false }).limit(limit),
  ]);
  const items: ActivityItem[] = [
    ...collapseRsvps((rsvps ?? []).map((r) => ({
      guest_id: r.guest_id, status: r.status as RsvpStatus, channel: r.channel, responded_at: r.responded_at as string,
      name: fullName(r.guest as unknown as { first_name: string; last_name: string | null }),
    }))),
    ...(checkins ?? []).map((g) => ({ id: `in-${g.id}`, kind: "checkin" as const, at: g.checked_in_at as string, name: fullName(g) })),
    ...(sessionCheckins ?? []).map((c) => ({
      id: `in-${c.session_id}-${c.guest_id}`, kind: "checkin" as const, at: c.checked_in_at as string,
      name: fullName(c.guest as unknown as { first_name: string; last_name: string | null }),
      where: (c.session as unknown as { name: string } | null)?.name,
    })),
    ...(photos ?? []).map((p) => ({ id: `ph-${p.id}`, kind: "photo" as const, at: p.created_at, name: p.uploader_name || "A guest" })),
  ];
  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit);
}

export function timeAgo(iso: string, now = Date.now()) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}
