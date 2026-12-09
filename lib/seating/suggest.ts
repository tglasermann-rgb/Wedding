/**
 * Automatic seating: seats every guest without a seat, keeping households (and
 * "together" rules) at one table, grouping each side and shared tags, honouring
 * "keep apart" rules and placing guests with needs near exits / away from speakers.
 * Pure and deterministic so it can run in the browser and in tests.
 */

export interface SuggestTable { id: string; label: string; capacity: number; x: number; y: number; reserved?: boolean }
export interface SuggestGuest { id: string; householdId: string; side: string | null; tags: string[]; needs: string[] }
export interface SuggestRule { kind: "together" | "apart"; a: string; b: string }
export interface SuggestPoint { x: number; y: number }

export interface SuggestInput {
  tables: SuggestTable[];
  guests: SuggestGuest[]; // only guests that should get a seat
  seated: { guestId: string; tableId: string }[]; // existing assignments (kept)
  rules: SuggestRule[];
  exits?: SuggestPoint[];
  speakers?: SuggestPoint[];
}

export type SuggestIssue =
  | { kind: "no_room"; guestIds: string[] }
  | { kind: "split"; guestIds: string[]; tableIds: string[] }
  | { kind: "apart"; a: string; b: string; tableId: string }
  | { kind: "need"; guestId: string; need: string };

export interface SuggestResult { placed: { guestId: string; tableId: string }[]; issues: SuggestIssue[] }

const NEAR_EXIT = ["wheelchair", "walker", "near_exit"];

function dist(a: SuggestPoint, b: SuggestPoint) { return Math.hypot(a.x - b.x, a.y - b.y); }
const nearest = (p: SuggestPoint, pts: SuggestPoint[]) => (pts.length ? Math.min(...pts.map((q) => dist(p, q))) : Infinity);

export function suggestSeating(input: SuggestInput): SuggestResult {
  const guestById = new Map(input.guests.map((g) => [g.id, g]));
  const tables = [...input.tables]
    .filter((t) => !t.reserved)
    .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));

  // Table state
  const members = new Map<string, Set<string>>(tables.map((t) => [t.id, new Set()]));
  const sideCount = new Map<string, Map<string, number>>(tables.map((t) => [t.id, new Map()]));
  const tagCount = new Map<string, Map<string, number>>(tables.map((t) => [t.id, new Map()]));
  const tableOf = new Map<string, string>();
  const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  const add = (guestId: string, tableId: string, info?: SuggestGuest) => {
    members.get(tableId)?.add(guestId);
    tableOf.set(guestId, tableId);
    if (info?.side) bump(sideCount.get(tableId)!, info.side);
    for (const t of info?.tags ?? []) bump(tagCount.get(tableId)!, t);
  };
  for (const s of input.seated) if (members.has(s.tableId)) add(s.guestId, s.tableId, guestById.get(s.guestId));
  const free = (t: SuggestTable) => t.capacity - (members.get(t.id)?.size ?? 0);

  const apart = new Map<string, Set<string>>();
  for (const r of input.rules.filter((r) => r.kind === "apart")) {
    if (!apart.has(r.a)) apart.set(r.a, new Set());
    if (!apart.has(r.b)) apart.set(r.b, new Set());
    apart.get(r.a)!.add(r.b);
    apart.get(r.b)!.add(r.a);
  }

  // Groups: households joined by "together" rules (union-find), unseated guests only
  const parent = new Map<string, string>();
  const find = (x: string): string => { const p = parent.get(x) ?? x; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
  const union = (a: string, b: string) => parent.set(find(a), find(b));
  const todo = input.guests.filter((g) => !tableOf.has(g.id));
  for (const g of todo) parent.set(g.id, g.id);
  const firstOfHousehold = new Map<string, string>();
  for (const g of todo) {
    const f = firstOfHousehold.get(g.householdId);
    if (f) union(g.id, f); else firstOfHousehold.set(g.householdId, g.id);
  }
  for (const r of input.rules.filter((r) => r.kind === "together")) if (parent.has(r.a) && parent.has(r.b)) union(r.a, r.b);
  const groupMap = new Map<string, SuggestGuest[]>();
  for (const g of todo) { const k = find(g.id); groupMap.set(k, [...(groupMap.get(k) ?? []), g]); }

  const mode = (vals: string[]) => {
    const c = new Map<string, number>();
    for (const v of vals) bump(c, v);
    return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "";
  };
  const groups = [...groupMap.values()].map((gs) => ({
    guests: gs,
    side: mode(gs.map((g) => g.side ?? "").filter(Boolean)),
    tag: mode(gs.flatMap((g) => g.tags)),
    needsExit: gs.some((g) => g.needs.some((n) => NEAR_EXIT.includes(n))),
    quiet: gs.some((g) => g.needs.includes("away_from_speakers")),
  }));
  // Side, then tag, then biggest groups first so they still find room together
  groups.sort((a, b) => a.side.localeCompare(b.side) || a.tag.localeCompare(b.tag) || b.guests.length - a.guests.length || a.guests[0].id.localeCompare(b.guests[0].id));
  // Guests with access needs choose first so they get the best tables
  groups.sort((a, b) => Number(b.needsExit) - Number(a.needsExit));

  const exits = input.exits ?? [], speakers = input.speakers ?? [];
  const maxD = Math.max(1, ...tables.flatMap((t) => [nearest(t, exits), nearest(t, speakers)]).filter(Number.isFinite));
  const conflicts = (ids: string[], tableId: string) =>
    ids.some((id) => [...(apart.get(id) ?? [])].some((o) => tableOf.get(o) === tableId));

  const score = (t: SuggestTable, grp: (typeof groups)[number]) => {
    const n = members.get(t.id)!.size;
    let s = 0;
    if (grp.side) {
      const same = sideCount.get(t.id)!.get(grp.side) ?? 0;
      s += same > 0 ? 6 : 0;
      if (n > 0 && same === 0) s -= 4; // don't mix sides when avoidable
    }
    for (const g of grp.guests) for (const tag of g.tags) s += Math.min(tagCount.get(t.id)!.get(tag) ?? 0, 3);
    if (n > 0) s += 2; // fill started tables before opening new ones
    s -= (free(t) - grp.guests.length) * 0.15; // tight fit
    if (grp.needsExit && exits.length) s += 8 * (1 - nearest(t, exits) / maxD);
    if (grp.quiet && speakers.length) s += 6 * (nearest(t, speakers) / maxD);
    return s;
  };

  const placed: SuggestResult["placed"] = [];
  const issues: SuggestIssue[] = [];
  const place = (g: SuggestGuest, t: SuggestTable) => { add(g.id, t.id, g); placed.push({ guestId: g.id, tableId: t.id }); };

  for (const grp of groups) {
    const ids = grp.guests.map((g) => g.id);
    const fits = tables.filter((t) => free(t) >= ids.length && !conflicts(ids, t.id));
    if (fits.length) {
      const best = fits.reduce((a, b) => (score(b, grp) > score(a, grp) ? b : a));
      for (const g of grp.guests) place(g, best);
      continue;
    }
    // Split across tables, largest openings first
    const used = new Set<string>();
    const left: string[] = [];
    for (const g of grp.guests) {
      const opts = tables.filter((t) => free(t) > 0 && !conflicts([g.id], t.id))
        .sort((a, b) => Number(used.has(b.id)) - Number(used.has(a.id)) || free(b) - free(a) || score(b, grp) - score(a, grp));
      if (!opts.length) { left.push(g.id); continue; }
      place(g, opts[0]);
      used.add(opts[0].id);
    }
    if (used.size > 1) issues.push({ kind: "split", guestIds: ids.filter((i) => !left.includes(i)), tableIds: [...used] });
    if (left.length) issues.push({ kind: "no_room", guestIds: left });
  }

  // Report rules and needs that still aren't met
  for (const r of input.rules.filter((r) => r.kind === "apart")) {
    const ta = tableOf.get(r.a);
    if (ta && ta === tableOf.get(r.b)) issues.push({ kind: "apart", a: r.a, b: r.b, tableId: ta });
  }
  if (exits.length) {
    const close = new Set([...tables].sort((a, b) => nearest(a, exits) - nearest(b, exits)).slice(0, Math.max(2, Math.ceil(tables.length / 3))).map((t) => t.id));
    for (const p of placed) {
      const g = guestById.get(p.guestId)!;
      const need = g.needs.find((n) => NEAR_EXIT.includes(n));
      if (need && !close.has(p.tableId)) issues.push({ kind: "need", guestId: g.id, need });
    }
  }
  return { placed, issues };
}
