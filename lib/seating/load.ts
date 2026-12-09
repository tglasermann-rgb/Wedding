import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LayoutItemRow, LayoutRow, SeatingTableRow } from "../types";
import { firstFreeSeat } from "./validate";

export interface SeatedGuest { id: string; name: string; meal: string | null; seat: number }
export interface PlanData {
  layout: LayoutRow;
  tables: SeatingTableRow[];
  items: LayoutItemRow[];
  byTable: Map<string, SeatedGuest[]>;
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

/** Everything needed to draw and list a floor plan. Works with the user or the service client. */
export async function loadPlan(sb: SupabaseClient, layout: LayoutRow): Promise<PlanData> {
  const [{ data: tables }, { data: items }, { data: seats }] = await Promise.all([
    sb.from("seating_tables").select("*").eq("layout_id", layout.id),
    sb.from("layout_items").select("*").eq("layout_id", layout.id),
    sb.from("seat_assignments").select("table_id, seat_index, guest:guests(id, first_name, last_name, meal)").eq("layout_id", layout.id),
  ]);
  const ts = ((tables ?? []) as SeatingTableRow[]).sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
  const byTable = new Map<string, SeatedGuest[]>(ts.map((t) => [t.id, []]));
  for (const t of ts) {
    const rows = (seats ?? []).filter((s) => s.table_id === t.id);
    const taken: number[] = [];
    const placed: SeatedGuest[] = [];
    for (const s of rows.filter((r) => r.seat_index !== null && r.seat_index < t.capacity)) {
      if (taken.includes(s.seat_index!)) continue;
      taken.push(s.seat_index!);
      const g = s.guest as unknown as { id: string; first_name: string; last_name: string | null; meal: string | null };
      placed.push({ id: g.id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), meal: g.meal, seat: s.seat_index! });
    }
    for (const s of rows) {
      const g = s.guest as unknown as { id: string; first_name: string; last_name: string | null; meal: string | null };
      if (placed.some((p) => p.id === g.id)) continue;
      const i = firstFreeSeat(t.capacity, taken) ?? t.capacity + placed.length;
      taken.push(i);
      placed.push({ id: g.id, name: `${g.first_name} ${g.last_name ?? ""}`.trim(), meal: g.meal, seat: i });
    }
    byTable.set(t.id, placed.sort((a, b) => a.seat - b.seat));
  }
  return { layout, tables: ts, items: (items ?? []) as LayoutItemRow[], byTable };
}

export function seatInitials(plan: PlanData) {
  return new Map(plan.tables.map((t) => {
    const arr: string[] = [];
    for (const g of plan.byTable.get(t.id) ?? []) arr[g.seat] = initials(g.name);
    return [t.id, arr];
  }));
}
export const seatedCounts = (plan: PlanData) => new Map(plan.tables.map((t) => [t.id, plan.byTable.get(t.id)?.length ?? 0]));

export function mealCounts(guests: { meal: string | null }[]) {
  const m = new Map<string, number>();
  for (const g of guests) if (g.meal) m.set(g.meal, (m.get(g.meal) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}
