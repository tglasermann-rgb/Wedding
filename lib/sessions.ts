/**
 * Who is invited to which part of the celebration. A session is either open to everyone (invite_all)
 * or only to the guests listed for it in session_invites.
 */
import type { SessionRow } from "./types";

type S = Pick<SessionRow, "id" | "invite_all">;

/** Session ids a guest is invited to, given the session_ids listed for them. */
export function invitedSessionIds(sessions: S[], listed: Iterable<string>): string[] {
  const set = new Set(listed);
  return sessions.filter((s) => s.invite_all || set.has(s.id)).map((s) => s.id);
}

/** Whether a guest is invited to a session; a guest without an `invited` list is invited to everything. */
export const isInvitedTo = (g: { invited?: string[] }, sessionId: string) => !g.invited || g.invited.includes(sessionId);

/** Sessions anyone in a group of guests is invited to, in the sessions' order. */
export function sessionsForGuests<T extends S>(sessions: T[], guests: { invited?: string[] }[]): T[] {
  return sessions.filter((s) => s.invite_all || guests.some((g) => isInvitedTo(g, s.id)));
}

/** Sessions shown to people without a personal link (the public website, the generic calendar file). */
export const publicSessions = <T extends S>(sessions: T[]) => sessions.filter((s) => s.invite_all);

/** Group session_invites rows by guest. */
export function listedByGuest(rows: { guest_id: string; session_id: string }[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const r of rows) m.set(r.guest_id, [...(m.get(r.guest_id) ?? []), r.session_id]);
  return m;
}
