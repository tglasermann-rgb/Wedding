import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { loadPlan, mealCounts, seatedCounts, seatInitials } from "@/lib/seating/load";
import type { LayoutRow } from "@/lib/types";
import { FloorPlanSvg, inventory } from "@/components/floor-plan-svg";
import { PrintButton } from "./print-button";

const VIEWS = [["floor", "Floor plan"], ["chart", "Seating chart"], ["escort", "Escort cards"]] as const;

export default async function SeatingPrint({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ view?: string; plan?: string }> }) {
  const { eventId } = await params;
  const sp = await searchParams;
  const view = sp.view ?? "floor";
  const { supabase, event } = await requireEvent(eventId, { area: "seating" });
  const { data: layouts } = await supabase.from("venue_layouts").select("*").eq("event_id", eventId).order("created_at").returns<LayoutRow[]>();
  const layout = layouts?.find((l) => l.id === sp.plan) ?? layouts?.[0];
  const q = layout && layout.id !== layouts?.[0]?.id ? `&plan=${layout.id}` : "";
  if (!layout) return <p>No floor plan yet.</p>;
  const plan = await loadPlan(supabase, layout);
  const title = event.hosts ?? event.title;
  const all = plan.tables.flatMap((t) => (plan.byTable.get(t.id) ?? []).map((g) => ({ ...g, table: t.label })));

  return (
    <div className="space-y-6 bg-white p-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full bg-stone-100 p-1 text-sm">
          {VIEWS.map(([k, l]) => (
            <Link key={k} href={`?view=${k}${q}`} className={`rounded-full px-4 py-1.5 ${view === k ? "bg-stone-900 text-white" : "text-stone-600"}`}>{l}</Link>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <Link href={`/dashboard/${eventId}/seating${q ? `?${q.slice(1)}` : ""}`} className="text-sm underline">Back to the editor</Link>
          <PrintButton />
        </div>
      </div>

      {view === "floor" && (() => {
        const inv = inventory(plan.tables, plan.items);
        return (
          <div className="space-y-4">
            <header><h1 className="font-serif text-3xl">{title}</h1><p className="text-sm text-stone-500">{layout.name} · floor plan</p></header>
            <FloorPlanSvg width={layout.width} height={layout.height} tables={plan.tables} items={plan.items} seated={seatedCounts(plan)} />
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h2 className="mb-2 font-semibold">Inventory</h2>
                <ul className="text-sm">{inv.rows.map(([k, n]) => <li key={k} className="flex justify-between border-b border-dotted py-0.5"><span>{k}</span><b>{n}</b></li>)}
                  <li className="flex justify-between py-0.5"><span>Chairs</span><b>{inv.chairs}</b></li></ul>
              </div>
              {all.some((g) => g.meal) && <div>
                <h2 className="mb-2 font-semibold">Meals</h2>
                <ul className="text-sm">{mealCounts(all).map(([k, n]) => <li key={k} className="flex justify-between border-b border-dotted py-0.5"><span>{k}</span><b>{n}</b></li>)}</ul>
              </div>}
            </div>
          </div>
        );
      })()}

      {view === "chart" && (
        <div className="space-y-4">
          <header><h1 className="font-serif text-3xl">{title}</h1><p className="text-sm text-stone-500">Seating chart · {all.length} guests at {plan.tables.length} tables</p></header>
          <FloorPlanSvg width={layout.width} height={layout.height} tables={plan.tables} items={plan.items} initialsOf={seatInitials(plan)} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3" style={{ breakBefore: "page" }}>
            {plan.tables.map((t) => {
              const gs = plan.byTable.get(t.id) ?? [];
              return (
                <div key={t.id} className="break-inside-avoid rounded-lg border border-stone-300 p-3">
                  <div className="flex justify-between font-semibold"><span>Table {t.label}</span><span className="text-xs font-normal text-stone-500">{gs.length}/{t.capacity}</span></div>
                  <ol className="mt-1 text-sm">{gs.map((g) => <li key={g.id} className="flex justify-between gap-2"><span>{g.seat + 1}. {g.name}</span><span className="text-xs text-stone-500">{g.meal ?? ""}</span></li>)}</ol>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "escort" && (
        <div>
          <h1 className="mb-4 text-center font-serif text-3xl">Find your seat</h1>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[...all].sort((a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0], "en") || a.name.localeCompare(b.name)).map((g) => (
              <div key={g.id} className="flex break-inside-avoid flex-col items-center justify-center rounded border border-stone-300 px-3 py-5 text-center">
                <div className="font-serif text-xl">{g.name}</div>
                <div className="mt-1 text-xs tracking-widest text-stone-500 uppercase">Table</div>
                <div className="font-serif text-3xl">{g.table}</div>
                {g.meal && <div className="mt-1 text-xs text-stone-400">{g.meal}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
