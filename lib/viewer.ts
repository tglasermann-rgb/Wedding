/**
 * View-only RSVP page (/v/<token>) for parents and family: who said yes, who said no, who hasn't answered.
 * Only names and answers leave the server: no emails, phones, notes or personal RSVP links (those can change an answer).
 */
import { guestStatus } from "./messaging/audience";
import { isInvitedTo } from "./sessions";
import type { GuestWithContext, RsvpStatus, SessionRow } from "./types";

export const newViewerToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
export const isViewerToken = (t: string) => /^[a-f0-9]{32}$/.test(t);

export interface ViewerPerson {
  name: string;
  child: boolean;
  status: RsvpStatus;
  /** One answer per event of the celebration this person is invited to (only when there are several events). */
  bySession: { id: string; status: RsvpStatus }[];
}

export interface ViewerInvitation {
  key: string;
  name: string;
  side: string | null;
  status: RsvpStatus;
  people: ViewerPerson[];
}

export interface ViewerCounts { yes: number; no: number; waiting: number }

export interface ViewerData {
  sessions: { id: string; name: string; people: ViewerCounts; adults: number; kids: number }[];
  people: ViewerCounts;
  invitations: ViewerCounts & { total: number };
  list: ViewerInvitation[];
}

const name = (g: GuestWithContext) => [g.first_name, g.last_name].filter(Boolean).join(" ") || "Guest";
const bump = (c: ViewerCounts, s: RsvpStatus) => { if (s === "yes") c.yes++; else if (s === "no") c.no++; else c.waiting++; };
const zero = (): ViewerCounts => ({ yes: 0, no: 0, waiting: 0 });

/** An invitation is "yes" if anyone is coming, "no" if everyone declined, "maybe" if someone said maybe, else waiting. */
export function invitationStatus(people: { status: RsvpStatus }[]): RsvpStatus {
  if (people.some((p) => p.status === "yes")) return "yes";
  if (people.length && people.every((p) => p.status === "no")) return "no";
  if (people.some((p) => p.status === "maybe")) return "maybe";
  return "pending";
}

export function buildViewerData(guests: GuestWithContext[], sessions: SessionRow[]): ViewerData {
  const multi = sessions.length > 1;
  const byHousehold = new Map<string, { name: string; side: string | null; people: ViewerPerson[] }>();
  const people = zero();
  for (const g of guests) {
    const status = guestStatus(g);
    bump(people, status);
    const p: ViewerPerson = {
      name: name(g), child: g.is_child, status,
      bySession: multi ? sessions.filter((s) => isInvitedTo(g, s.id)).map((s) => ({ id: s.id, status: guestStatus(g, s.id) })) : [],
    };
    const h = byHousehold.get(g.household_id) ?? { name: g.household.name, side: g.household.side, people: [] };
    h.people.push(p);
    byHousehold.set(g.household_id, h);
  }
  const invitations = { ...zero(), total: byHousehold.size };
  const list = [...byHousehold.values()].map((h, i) => {
    const status = invitationStatus(h.people);
    bump(invitations, status);
    return { key: String(i), name: h.name || h.people[0]?.name || "Invitation", side: h.side, status, people: h.people };
  }).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

  const bySession = sessions.map((s) => {
    const c = zero();
    let adults = 0, kids = 0;
    for (const g of guests) {
      if (!isInvitedTo(g, s.id)) continue;
      const st = guestStatus(g, s.id);
      bump(c, st);
      if (st === "yes") { if (g.is_child) kids++; else adults++; }
    }
    return { id: s.id, name: s.name, people: c, adults, kids };
  });
  return { sessions: bySession, people, invitations, list };
}

/** Case- and accent-insensitive text for the search box. */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function matchesSearch(inv: ViewerInvitation, q: string) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fold([inv.name, ...inv.people.map((p) => p.name)].join(" "));
  return words.every((w) => hay.includes(w));
}
