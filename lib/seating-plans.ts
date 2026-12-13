/**
 * Floor plans per event. A plan with session_id null is the main plan; others belong to one event
 * of the celebration (the Shabbat dinner, the welcome party…), and a guest can sit at a different table in each.
 */

/** A seat_assignments row read with `guest_id, table:seating_tables(label), layout:venue_layouts(session_id)`. */
export interface PlanSeat {
  guest_id: string;
  table: { label: string } | null;
  layout: { session_id: string | null } | null;
}

export const PLAN_SEAT_SELECT = "guest_id, table:seating_tables(label), layout:venue_layouts(session_id)";

/** Supabase types embedded rows loosely; this normalises them. */
export function asPlanSeats(rows: unknown[] | null | undefined): PlanSeat[] {
  return (rows ?? []).map((r) => {
    const x = r as { guest_id: string; table: unknown; layout: unknown };
    const one = <T,>(v: unknown) => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null)) as T | null;
    return { guest_id: x.guest_id, table: one<{ label: string }>(x.table), layout: one<{ session_id: string | null }>(x.layout) };
  });
}

const sessionOf = (s: PlanSeat) => s.layout?.session_id ?? null;

/**
 * One line per guest: the main plan's table, then "Shabbat dinner: Table 2" for each other event's plan.
 * `sessionNames` maps session ids to their names.
 */
export function tableLabels(seats: PlanSeat[], sessionNames: Map<string, string>): Map<string, string> {
  const parts = new Map<string, { main: string[]; other: string[] }>();
  for (const s of seats) {
    if (!s.table?.label) continue;
    const p = parts.get(s.guest_id) ?? { main: [], other: [] };
    const sid = sessionOf(s);
    if (!sid) p.main.push(s.table.label);
    else p.other.push(`${sessionNames.get(sid) ?? "Other event"}: ${s.table.label}`);
    parts.set(s.guest_id, p);
  }
  return new Map([...parts].map(([g, p]) => [g, [...new Set([...p.main, ...p.other])].join(" · ")]));
}

/**
 * The table of each guest for one event: its own plan when it has one, otherwise the main plan.
 * With `sessionId` null, only the main plan.
 */
export function tablesFor(seats: PlanSeat[], sessionId: string | null): Map<string, string> {
  const hasOwn = !!sessionId && seats.some((s) => sessionOf(s) === sessionId);
  const want = hasOwn ? sessionId : null;
  const out = new Map<string, string>();
  for (const s of seats) {
    if (sessionOf(s) !== want || !s.table?.label) continue;
    out.set(s.guest_id, out.has(s.guest_id) ? `${out.get(s.guest_id)} & ${s.table.label}` : s.table.label);
  }
  return out;
}
