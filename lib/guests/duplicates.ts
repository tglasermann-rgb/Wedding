/**
 * Possible duplicate guests: the same person added twice (by the couple and by a parent), or typed twice
 * with a small typo. Placeholders such as "Guest Rodriguez" are not people yet, so they are skipped.
 */
export interface DupGuest {
  id: string;
  household_id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
}

export type DupReason = "same_name" | "swapped_name" | "similar_name" | "same_email" | "same_phone";
export interface DupPair { a: string; b: string; reason: DupReason }

const RANK: Record<DupReason, number> = { same_name: 5, same_email: 4, same_phone: 4, swapped_name: 3, similar_name: 2 };
const PLACEHOLDERS = new Set(["guest", "invitado", "invitada", "plus one", "plus-one", "+1", "acompanante", "tbd", "guest of", "partner", "pareja"]);

export const fold = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9@+ ]/g, " ").replace(/\s+/g, " ").trim();

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Edit distance, stopping early once it passes `max`. */
export function distance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const isPlaceholder = (g: DupGuest) => !fold(g.first_name) || PLACEHOLDERS.has(fold(g.first_name));

/** Pairs worth a look, most certain first. `dismissed` holds pairKey()s marked "not a duplicate". */
export function findDuplicates(guests: DupGuest[], dismissed: Set<string> = new Set()): DupPair[] {
  const found = new Map<string, DupPair>();
  const add = (a: DupGuest, b: DupGuest, reason: DupReason) => {
    const key = pairKey(a.id, b.id);
    if (dismissed.has(key)) return;
    const cur = found.get(key);
    if (!cur || RANK[reason] > RANK[cur.reason]) found.set(key, { a: a.id < b.id ? a.id : b.id, b: a.id < b.id ? b.id : a.id, reason });
  };
  const people = guests.map((g) => ({
    g,
    full: fold(`${g.first_name} ${g.last_name ?? ""}`),
    swapped: fold(`${g.last_name ?? ""} ${g.first_name}`),
    hasLast: !!fold(g.last_name),
    named: !isPlaceholder(g),
    email: fold(g.email),
    phone: (g.phone ?? "").replace(/[^\d+]/g, ""),
  }));
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const x = people[i], y = people[j];
      const otherInvitation = x.g.household_id !== y.g.household_id;
      // One email or phone per invitation is normal; across two invitations it is the same person or family.
      if (otherInvitation && x.email && x.email === y.email) add(x.g, y.g, "same_email");
      if (otherInvitation && x.phone.length >= 7 && x.phone === y.phone) add(x.g, y.g, "same_phone");
      if (!x.named || !y.named || !x.hasLast || !y.hasLast) continue;
      if (x.full === y.full) add(x.g, y.g, "same_name");
      else if (x.full === y.swapped) add(x.g, y.g, "swapped_name");
      else if (Math.min(x.full.length, y.full.length) >= 8) {
        const allowed = Math.min(x.full.length, y.full.length) >= 14 ? 2 : 1;
        if (distance(x.full, y.full, allowed) <= allowed) add(x.g, y.g, "similar_name");
      }
    }
  }
  return [...found.values()].sort((p, q) => RANK[q.reason] - RANK[p.reason]);
}

export const REASON_TEXT: Record<DupReason, string> = {
  same_name: "Same name",
  swapped_name: "Same name, first and last swapped",
  similar_name: "Almost the same name",
  same_email: "Same email, different invitations",
  same_phone: "Same phone, different invitations",
};
