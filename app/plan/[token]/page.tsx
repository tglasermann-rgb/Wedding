import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadPlan, mealCounts, seatedCounts } from "@/lib/seating/load";
import type { LayoutRow } from "@/lib/types";
import { FloorPlanSvg, inventory } from "@/components/floor-plan-svg";

export const metadata: Metadata = { title: "Floor plan", robots: { index: false } };

/** Read-only floor plan for venues and planners. The token is the authorisation. */
export default async function VendorPlan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{16,64}$/.test(token)) notFound();
  const sb = createAdminClient();
  const { data: layout } = await sb.from("venue_layouts").select("*, event:events(title, hosts, event_date, status)").eq("share_token", token).eq("share_enabled", true).maybeSingle();
  if (!layout) notFound();
  const event = layout.event as unknown as { title: string; hosts: string | null; event_date: string | null; status: string };
  if (event.status === "archived") notFound();
  const plan = await loadPlan(sb, layout as LayoutRow);
  const inv = inventory(plan.tables, plan.items);
  const all = plan.tables.flatMap((t) => plan.byTable.get(t.id) ?? []);

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header>
        <p className="text-xs tracking-widest text-stone-500 uppercase">Floor plan for vendors</p>
        <h1 className="font-display text-4xl font-bold tracking-tight">{event.hosts ?? event.title}</h1>
        <p className="text-sm text-stone-500">
          {layout.name}{event.event_date ? ` · ${new Date(event.event_date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}` : ""}
        </p>
      </header>
      <div className="rounded-2xl border border-stone-200 bg-white p-3">
        <FloorPlanSvg width={layout.width} height={layout.height} tables={plan.tables} items={plan.items} seated={seatedCounts(plan)} />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="mb-2 font-semibold">Inventory</h2>
          <ul className="text-sm">
            {inv.rows.map(([k, n]) => <li key={k} className="flex justify-between border-b border-dotted py-1"><span>{k}</span><b>{n}</b></li>)}
            <li className="flex justify-between py-1"><span>Chairs</span><b>{inv.chairs}</b></li>
          </ul>
        </section>
        {layout.share_seating && all.some((g) => g.meal) && (
          <section className="rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="mb-2 font-semibold">Meals ({all.length} seated)</h2>
            <ul className="text-sm">{mealCounts(all).map(([k, n]) => <li key={k} className="flex justify-between border-b border-dotted py-1"><span>{k}</span><b>{n}</b></li>)}</ul>
          </section>
        )}
      </div>
      {layout.share_seating && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          {plan.tables.map((t) => (
            <section key={t.id} className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex justify-between font-semibold"><span>Table {t.label}</span><span className="text-xs font-normal text-stone-500">{plan.byTable.get(t.id)?.length ?? 0}/{t.capacity}</span></div>
              <ol className="mt-1 text-sm">{(plan.byTable.get(t.id) ?? []).map((g) => <li key={g.id} className="flex justify-between gap-2"><span>{g.name}</span><span className="text-xs text-stone-500">{g.meal ?? ""}</span></li>)}</ol>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
