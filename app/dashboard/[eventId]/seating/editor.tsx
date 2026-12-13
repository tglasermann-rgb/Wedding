"use client";
import type Konva from "konva";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Circle, Ellipse, Group, Layer, Line, Rect, Stage, Text } from "react-konva";
import {
  ITEM_PRESETS, itemPreset, PX_PER_FT, pxToFt, ftToPx, SEAT_RADIUS, seatPositions, TABLE_PRESETS, tablePreset, tableReach, tableSize,
  type TablePreset,
} from "@/lib/seating/geometry";
import { suggestSeating, type SuggestIssue } from "@/lib/seating/suggest";
import { firstFreeSeat, validateSeating, type SeatingWarning } from "@/lib/seating/validate";
import { needLabel } from "@/lib/guests/profile";
import type { LayoutItemRow, LayoutRow, RsvpStatus, SeatAssignmentRow, SeatingConstraintRow, SeatingTableRow, TableShape } from "@/lib/types";
import { Button, Input, Select } from "@/components/ui";
import { Toggle } from "@/components/toggle";
import {
  addConstraint, addItem, addTable, assignGuest, clearSeats, deleteConstraint, deleteItem, deleteTable, resetShareLink, saveSeats,
  updateItem, updateLayout, updateTable,
} from "./actions";

export interface EditorGuest {
  id: string; name: string; householdId: string; household: string; side: string | null; status: RsvpStatus;
  isChild: boolean; meal: string | null; tags: string[]; needs: string[];
}
export interface EditorProps {
  eventId: string;
  eventTitle: string;
  appUrl: string;
  layout: LayoutRow;
  canEdit: boolean;
  guests: EditorGuest[];
  initialTables: SeatingTableRow[];
  initialItems: LayoutItemRow[];
  initialAssignments: SeatAssignmentRow[];
  initialConstraints: SeatingConstraintRow[];
}

type Mode = "layout" | "seating";
type Sel = { kind: "table" | "item"; id: string } | null;
type Filter = "unseated" | "seated" | "all";
interface Proposal { before: SeatAssignmentRow[]; added: Set<string>; issues: SuggestIssue[] }

const STATUS_COLOR: Record<RsvpStatus, string> = { yes: "#2e1f3a", maybe: "#d97706", no: "#dc2626", pending: "#a8a29e" };
const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
const snap = (v: number) => Math.round(v / (PX_PER_FT / 2)) * (PX_PER_FT / 2);
const rot = (p: { x: number; y: number }, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: p.x * Math.cos(a) - p.y * Math.sin(a), y: p.x * Math.sin(a) + p.y * Math.cos(a) };
};
const specOf = (t: SeatingTableRow) => ({ sizeIn: t.size_in, oneSided: t.one_sided });

/** Where each guest sits at a table: honours seat_index, then fills gaps. */
function seatMap(t: SeatingTableRow, at: SeatAssignmentRow[]) {
  const bySeat = new Map<number, string>();
  const extra: string[] = [];
  for (const a of at) {
    if (a.seat_index !== null && a.seat_index < t.capacity && !bySeat.has(a.seat_index)) bySeat.set(a.seat_index, a.guest_id);
    else extra.push(a.guest_id);
  }
  for (const gid of extra) { const i = firstFreeSeat(t.capacity, [...bySeat.keys()]); if (i !== null) bySeat.set(i, gid); }
  return bySeat;
}

function PresetIcon({ p, size = 56 }: { p: TablePreset; size?: number }) {
  const spec = { sizeIn: p.sizeIn, oneSided: p.oneSided };
  const s = tableSize(p.shape, p.capacity, spec);
  const seats = seatPositions(p.shape, p.capacity, spec);
  const r = tableReach(p.shape, p.capacity, spec);
  return (
    <svg viewBox={`${-r} ${-r} ${r * 2} ${r * 2}`} width={size} height={size}>
      {seats.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={SEAT_RADIUS} fill="#fff" stroke="currentColor" strokeWidth={3} />)}
      {p.shape === "round" ? <circle r={s.radius} fill="#fff" stroke="currentColor" strokeWidth={3} />
        : <rect x={-s.width / 2} y={-s.height / 2} width={s.width} height={s.height} fill="#fff" stroke="currentColor" strokeWidth={3} />}
    </svg>
  );
}

export function SeatingEditor(props: EditorProps) {
  const { eventId, canEdit, guests, appUrl } = props;
  const [layout, setLayout] = useState(props.layout);
  const [tables, setTables] = useState(props.initialTables);
  const [items, setItems] = useState(props.initialItems);
  const [assignments, setAssignments] = useState(props.initialAssignments);
  const [constraints, setConstraints] = useState(props.initialConstraints);
  const [mode, setMode] = useState<Mode>(props.initialTables.length ? "seating" : "layout");
  const [sel, setSel] = useState<Sel>(null);
  const [selGuest, setSelGuest] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("unseated");
  const [q, setQ] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [review, setReview] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [view, setView] = useState({ scale: 0.5, x: 40, y: 40 });
  const [size, setSize] = useState({ w: 800, h: 640 });
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage>(null);
  const fitted = useRef(false);

  const fit = (w = size.w, h = size.h) => {
    const scale = Math.min((w - 60) / layout.width, (h - 60) / layout.height);
    setView({ scale, x: (w - layout.width * scale) / 2, y: (h - layout.height * scale) / 2 });
  };

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth, h = Math.max(420, Math.min(760, window.innerHeight - 260));
      setSize({ w, h });
      if (!fitted.current) { fitted.current = true; fit(w, h); }
    });
    ro.observe(el);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guestById = useMemo(() => new Map(guests.map((g) => [g.id, g])), [guests]);
  const tableOf = useMemo(() => new Map(assignments.map((a) => [a.guest_id, a.table_id])), [assignments]);
  const warnings = useMemo(
    () => validateSeating({ tables, assignments, constraints, guestHousehold: Object.fromEntries(guests.map((g) => [g.id, g.householdId])) }),
    [tables, assignments, constraints, guests],
  );
  const overCap = new Set(warnings.filter((w) => w.kind === "over_capacity").map((w) => (w as { tableId: string }).tableId));
  const seatable = guests.filter((g) => g.status !== "no");
  const seatedCount = assignments.filter((a) => guestById.has(a.guest_id)).length;
  const totalSeats = tables.reduce((a, t) => a + t.capacity, 0);

  const run = (fn: () => Promise<unknown>) => start(async () => { try { setError(null); await fn(); } catch (e) { setError((e as Error).message); } });

  // ---------- seating ----------
  function seat(guestIds: string[], tableId: string, seatIndex?: number) {
    if (!canEdit) return;
    const t = tables.find((x) => x.id === tableId);
    if (!t) return;
    let next = assignments.filter((a) => !guestIds.includes(a.guest_id));
    const changes: { guestId: string; seatIndex: number | null }[] = [];
    guestIds.forEach((gid, i) => {
      const taken = [...seatMap(t, next.filter((a) => a.table_id === tableId)).keys()];
      const idx = i === 0 && seatIndex !== undefined && !taken.includes(seatIndex) ? seatIndex : firstFreeSeat(t.capacity, taken);
      next = [...next, { layout_id: layout.id, guest_id: gid, table_id: tableId, event_id: eventId, seat_index: idx }];
      changes.push({ guestId: gid, seatIndex: idx });
    });
    setAssignments(next);
    setSelGuest(null);
    if (!proposal) run(async () => { for (const c of changes) await assignGuest(eventId, layout.id, c.guestId, tableId, c.seatIndex); });
  }

  function unseat(guestId: string) {
    setAssignments((a) => a.filter((x) => x.guest_id !== guestId));
    if (!proposal) run(() => assignGuest(eventId, layout.id, guestId, null, null));
  }

  function suggest() {
    const centers = (kinds: string[]) => items.filter((i) => kinds.includes(i.kind)).map((i) => ({ x: i.x, y: i.y }));
    const res = suggestSeating({
      tables: tables.map((t) => ({ id: t.id, label: t.label, capacity: t.capacity, x: t.x, y: t.y, reserved: t.preset === "sweetheart" || t.preset === "head" })),
      guests: seatable.map((g) => ({ id: g.id, householdId: g.householdId, side: g.side, tags: g.tags, needs: g.needs })),
      seated: assignments.map((a) => ({ guestId: a.guest_id, tableId: a.table_id })),
      rules: constraints.map((c) => ({ kind: c.kind, a: c.guest_a, b: c.guest_b })),
      exits: centers(["entrance", "exit"]),
      speakers: centers(["dj", "stage"]),
    });
    let next = [...assignments];
    for (const p of res.placed) {
      const t = tables.find((x) => x.id === p.tableId)!;
      const idx = firstFreeSeat(t.capacity, [...seatMap(t, next.filter((a) => a.table_id === t.id)).keys()]);
      next = [...next, { layout_id: layout.id, guest_id: p.guestId, table_id: p.tableId, event_id: eventId, seat_index: idx }];
    }
    setProposal({ before: assignments, added: new Set(res.placed.map((p) => p.guestId)), issues: res.issues });
    setAssignments(next);
    setMode("seating");
    setReview(res.issues.length > 0);
  }

  function keepProposal() {
    if (!proposal) return;
    const before = new Map(proposal.before.map((a) => [a.guest_id, a]));
    const changed = assignments.filter((a) => { const b = before.get(a.guest_id); return !b || b.table_id !== a.table_id || b.seat_index !== a.seat_index; });
    const removed = proposal.before.filter((b) => !tableOf.has(b.guest_id));
    setProposal(null);
    setReview(false);
    run(async () => {
      await saveSeats(eventId, layout.id, changed.map((a) => ({ guest_id: a.guest_id, table_id: a.table_id, seat_index: a.seat_index })));
      for (const r of removed) await assignGuest(eventId, layout.id, r.guest_id, null, null);
    });
  }

  function undoProposal() {
    if (!proposal) return;
    setAssignments(proposal.before);
    setProposal(null);
    setReview(false);
  }

  // ---------- layout ----------
  const viewCenter = () => {
    const x = (size.w / 2 - view.x) / view.scale, y = (size.h / 2 - view.y) / view.scale;
    const jitter = ((tables.length + items.length) % 5) * PX_PER_FT;
    return { x: snap(Math.min(Math.max(x + jitter, 60), layout.width - 60)), y: snap(Math.min(Math.max(y + jitter, 60), layout.height - 60)) };
  };

  function newTable(p: TablePreset) {
    const numbered = tables.filter((t) => /^\d+$/.test(t.label)).map((t) => Number(t.label));
    const label = p.name ?? String((numbered.length ? Math.max(...numbered) : 0) + 1);
    const input = { shape: p.shape, capacity: p.capacity, label, preset: p.id || null, size_in: p.sizeIn, one_sided: !!p.oneSided, ...viewCenter() };
    run(async () => {
      const t = await addTable(eventId, layout.id, input);
      setTables((ts) => [...ts, t]);
      setSel({ kind: "table", id: t.id });
    });
  }

  function newItem(kind: string) {
    const p = itemPreset(kind)!;
    run(async () => {
      const it = await addItem(eventId, layout.id, { kind, label: p.label, w: ftToPx(p.wFt), h: ftToPx(p.hFt), ...viewCenter() });
      setItems((xs) => [...xs, it]);
      setSel({ kind: "item", id: it.id });
    });
  }

  const defined = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
  function patchTable(id: string, patch: Partial<SeatingTableRow>) {
    setTables((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const { label, shape, capacity, x, y, rotation, preset, size_in, one_sided } = patch;
    run(() => updateTable(eventId, id, defined({ label, shape, capacity, x, y, rotation, preset, size_in, one_sided })));
  }
  function patchItem(id: string, patch: Partial<LayoutItemRow>) {
    setItems((xs) => xs.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const { label, x, y, w, h, rotation } = patch;
    run(() => updateItem(eventId, id, defined({ label, x, y, w, h, rotation })));
  }
  function patchLayout(patch: Partial<LayoutRow>) {
    setLayout((l) => ({ ...l, ...patch }));
    const { name, width, height, share_enabled, share_seating } = patch;
    run(() => updateLayout(eventId, layout.id, defined({ name, width, height, share_enabled, share_seating })));
  }

  // ---------- canvas interaction ----------
  function onWheel(e: Konva.KonvaEventObject<WheelEvent>) {
    e.evt.preventDefault();
    const p = stage.current?.getPointerPosition();
    if (!p) return;
    const scale = Math.min(3, Math.max(0.15, view.scale * (e.evt.deltaY > 0 ? 0.92 : 1.08)));
    const wx = (p.x - view.x) / view.scale, wy = (p.y - view.y) / view.scale;
    setView({ scale, x: p.x - wx * scale, y: p.y - wy * scale });
  }
  const zoom = (f: number) => setView((v) => {
    const scale = Math.min(3, Math.max(0.15, v.scale * f));
    const cx = (size.w / 2 - v.x) / v.scale, cy = (size.h / 2 - v.y) / v.scale;
    return { scale, x: size.w / 2 - cx * scale, y: size.h / 2 - cy * scale };
  });

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    const st = stage.current;
    const ids = e.dataTransfer.getData("text/guests").split(",").filter(Boolean);
    if (!st || !ids.length) return;
    st.setPointersPositions(e);
    const sp = st.getPointerPosition();
    if (!sp) return;
    const p = { x: (sp.x - view.x) / view.scale, y: (sp.y - view.y) / view.scale };
    const t = tables.find((t) => Math.hypot(t.x - p.x, t.y - p.y) < tableReach(t.shape, t.capacity, specOf(t)));
    if (!t) return;
    const seats = seatPositions(t.shape, t.capacity, specOf(t)).map((s) => { const r = rot(s, t.rotation); return { x: t.x + r.x, y: t.y + r.y }; });
    let best = -1, bestD = SEAT_RADIUS * 1.8;
    seats.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bestD) { bestD = d; best = i; } });
    seat(ids, t.id, best >= 0 ? best : undefined);
  }

  // ---------- derived UI ----------
  const visibleGuests = guests
    .filter((g) => filter === "all" ? true : filter === "seated" ? tableOf.has(g.id) : !tableOf.has(g.id) && g.status !== "no")
    .filter((g) => !q || `${g.name} ${g.household} ${g.meal ?? ""} ${g.tags.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const groups = new Map<string, EditorGuest[]>();
  for (const g of visibleGuests) groups.set(g.household, [...(groups.get(g.household) ?? []), g]);
  const counts = { unseated: seatable.filter((g) => !tableOf.has(g.id)).length, seated: seatedCount, all: guests.length };

  const table = sel?.kind === "table" ? tables.find((t) => t.id === sel.id) : undefined;
  const item = sel?.kind === "item" ? items.find((t) => t.id === sel.id) : undefined;
  const guest = selGuest ? guestById.get(selGuest) : undefined;
  const tl = (id: string) => tables.find((t) => t.id === id)?.label ?? "?";
  const gn = (id: string) => guestById.get(id)?.name ?? "?";
  const warnText = (w: SeatingWarning) => {
    const c = (id: string) => constraints.find((x) => x.id === id);
    switch (w.kind) {
      case "over_capacity": return `Table ${tl(w.tableId)} has ${w.seated} people for ${w.capacity} chairs`;
      case "household_split": return `${guests.find((g) => g.householdId === w.householdId)?.household} is split across ${w.tableIds.map(tl).join(" and ")}`;
      case "together_violated": return `${gn(c(w.constraintId)!.guest_a)} and ${gn(c(w.constraintId)!.guest_b)} should sit together`;
      case "apart_violated": return `${gn(c(w.constraintId)!.guest_a)} and ${gn(c(w.constraintId)!.guest_b)} are both at ${tl(w.tableId)}`;
    }
  };
  const issueText = (i: SuggestIssue) => {
    switch (i.kind) {
      case "no_room": return `No chair left for ${i.guestIds.map(gn).join(", ")}. Add a table and suggest again.`;
      case "split": return `${i.guestIds.map(gn).join(", ")} are split across tables ${i.tableIds.map(tl).join(" and ")}.`;
      case "apart": return `${gn(i.a)} and ${gn(i.b)} are both at table ${tl(i.tableId)}.`;
      case "need": return `${gn(i.guestId)} (${needLabel(i.need)}) isn't at one of the tables nearest an exit.`;
    }
  };
  const shareUrl = `${appUrl}/plan/${layout.share_token}`;

  const grid: React.ReactNode[] = [];
  if (showGrid) {
    for (let x = 0; x <= layout.width; x += PX_PER_FT) grid.push(<Line key={`x${x}`} points={[x, 0, x, layout.height]} stroke={x % (PX_PER_FT * 5) ? "#f3f2f0" : "#e7e5e4"} strokeWidth={1} listening={false} />);
    for (let y = 0; y <= layout.height; y += PX_PER_FT) grid.push(<Line key={`y${y}`} points={[0, y, layout.width, y]} stroke={y % (PX_PER_FT * 5) ? "#f3f2f0" : "#e7e5e4"} strokeWidth={1} listening={false} />);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="truncate font-semibold">{props.eventTitle} · {layout.name}</div>
          <div className="text-xs text-stone-500">{pxToFt(layout.width)} ft × {pxToFt(layout.height)} ft · {tables.length} tables · {totalSeats} chairs · {saving ? "Saving…" : "Saved"}</div>
        </div>
        <div className="flex rounded-full bg-stone-100 p-1 text-sm">
          {(["layout", "seating"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setSel(null); }}
              className={`rounded-full px-4 py-1.5 font-medium transition ${mode === m ? "bg-stone-900 text-white shadow" : "text-stone-600"}`}>
              {m === "layout" ? "Layout" : <>Seating <span className={`ml-1 rounded-full px-1.5 text-xs ${mode === m ? "bg-white/20" : "bg-white"}`}>{seatedCount}/{seatable.length}</span></>}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && tables.length > 0 && !proposal && <Button onClick={suggest}>✦ Suggest seating</Button>}
          <a href={`/dashboard/${eventId}/seating/print?plan=${layout.id}`} className="inline-flex items-center rounded-lg border border-stone-300 px-3 py-2 text-sm hover:bg-stone-50">Print / PDF</a>
        </div>
      </div>

      {proposal && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-stone-900 px-5 py-3 text-white">
          <div>
            <div className="font-semibold">{seatedCount} of {seatable.length} seated</div>
            <div className={`text-sm ${proposal.issues.length ? "text-amber-300" : "text-emerald-300"}`}>
              {proposal.added.size} placed · {proposal.issues.length ? `${proposal.issues.length} to check` : "nothing to check"}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setReview((r) => !r)} className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-stone-900">Review</button>
            <button onClick={undoProposal} className="rounded-full bg-white px-4 py-1.5 text-sm font-medium text-stone-900">Undo</button>
            <button onClick={keepProposal} className="rounded-full bg-marigold px-5 py-1.5 text-sm font-semibold">Keep</button>
          </div>
          {review && (
            <ul className="w-full space-y-1 border-t border-white/15 pt-2 text-sm text-stone-200">
              {proposal.issues.length === 0 ? <li>Everyone fits: households together, each side at its own tables, and every rule is met.</li>
                : proposal.issues.map((i, k) => <li key={k}>⚠ {issueText(i)}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[280px_1fr_280px]">
        <aside className="flex max-h-[760px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {mode === "layout" ? (
            <div className="overflow-auto p-4">
              <div className="mb-2 text-sm font-semibold">Tables</div>
              <div className="grid grid-cols-3 gap-2">
                {TABLE_PRESETS.map((p) => (
                  <button key={p.id} disabled={!canEdit} onClick={() => newTable(p)} title={`${p.label} · seats ${p.capacity}`}
                    className="flex flex-col items-center gap-1 rounded-xl border border-stone-200 p-2 text-[11px] text-stone-700 hover:border-stone-900 disabled:opacity-50">
                    <PresetIcon p={p} size={40} />{p.label}<span className="text-stone-400">{p.capacity} seats</span>
                  </button>
                ))}
              </div>
              <div className="mt-5 mb-2 text-sm font-semibold">The room</div>
              <div className="grid grid-cols-2 gap-2">
                {ITEM_PRESETS.map((p) => (
                  <button key={p.kind} disabled={!canEdit} onClick={() => newItem(p.kind)}
                    className="flex items-center gap-2 rounded-xl border border-stone-200 px-2 py-2 text-left text-xs hover:border-stone-900 disabled:opacity-50">
                    <span className={`h-4 w-4 shrink-0 border border-stone-500 ${p.round ? "rounded-full" : "rounded-sm"}`} style={{ background: p.color }} />
                    <span>{p.label}<span className="block text-stone-400">{p.wFt}×{p.hFt} ft</span></span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-xs text-stone-500">Everything is to scale: one grid square is one foot. Drag to move; pieces snap every 6 inches.</p>
            </div>
          ) : (
            <>
              <div className="space-y-2 border-b border-stone-100 p-3">
                <div className="grid grid-cols-3 gap-1 rounded-full bg-stone-100 p-1 text-xs">
                  {(["unseated", "seated", "all"] as const).map((f) => (
                    <button key={f} onClick={() => setFilter(f)} className={`rounded-full py-1.5 font-medium capitalize ${filter === f ? "bg-white shadow" : "text-stone-500"}`}>
                      {f} <span className="text-stone-400">{counts[f]}</span>
                    </button>
                  ))}
                </div>
                <Input placeholder="Search guests, meals, tags…" value={q} onChange={(e) => setQ(e.target.value)} />
                <p className="text-xs text-stone-500">Drag a guest (or a whole household) onto a chair, or tap a guest and then a table.</p>
              </div>
              <div className="flex-1 space-y-2 overflow-auto p-3">
                {[...groups].map(([hh, gs]) => (
                  <div key={hh} className="overflow-hidden rounded-xl border border-stone-100">
                    <div draggable={canEdit} onDragStart={(e) => e.dataTransfer.setData("text/guests", gs.map((g) => g.id).join(","))}
                      className="cursor-grab bg-stone-50 px-3 py-1 text-xs font-medium text-stone-600">{hh} · {gs.length}</div>
                    {gs.map((g) => (
                      <div key={g.id} draggable={canEdit} onDragStart={(e) => e.dataTransfer.setData("text/guests", g.id)}
                        onClick={() => { setSelGuest(selGuest === g.id ? null : g.id); setSel(null); }}
                        className={`flex cursor-grab items-center gap-2 px-3 py-1.5 text-sm ${selGuest === g.id ? "bg-stone-900 text-white" : "hover:bg-stone-50"}`}>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: STATUS_COLOR[g.status] }}>{initials(g.name)}</span>
                        <span className="min-w-0 flex-1 truncate">{g.name}</span>
                        {g.needs.length > 0 && <span title={g.needs.map(needLabel).join(", ")} className="text-xs">★</span>}
                        {g.meal && <span className={`rounded-full px-1.5 text-[10px] ${selGuest === g.id ? "bg-white/20" : "bg-marigold/15 text-marigold-dark"}`}>{g.meal}</span>}
                        {tableOf.has(g.id) && <span className="text-[10px] opacity-60">T{tl(tableOf.get(g.id)!)}</span>}
                      </div>
                    ))}
                  </div>
                ))}
                {groups.size === 0 && <p className="py-8 text-center text-sm text-stone-500">{filter === "unseated" ? "Everyone has a seat 🎉" : "No guests here."}</p>}
              </div>
            </>
          )}
        </aside>

        <div className="relative">
          <div ref={wrap} onDragOver={(e) => e.preventDefault()} onDrop={onDrop} className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
            <Stage ref={stage} width={size.w} height={size.h} x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale} draggable
              onDragEnd={(e) => { if (e.target === e.target.getStage()) setView((v) => ({ ...v, x: e.target.x(), y: e.target.y() })); }}
              onWheel={onWheel}
              onClick={(e) => { if (e.target === e.target.getStage() || e.target.name() === "floor") { setSel(null); setSelGuest(null); } }}>
              <Layer>
                <Rect name="floor" x={0} y={0} width={layout.width} height={layout.height} fill="#fff" shadowBlur={12} shadowOpacity={0.08} />
                {grid}
                <Rect x={0} y={0} width={layout.width} height={layout.height} stroke="#2e1f3a" strokeWidth={4} listening={false} />
                <Text text={`${pxToFt(layout.width)} ft`} x={0} y={-28} width={layout.width} align="center" fontSize={16} fill="#78716c" listening={false} />
                <Text text={`${pxToFt(layout.height)} ft`} x={-28} y={layout.height / 2 + 30} rotation={-90} fontSize={16} fill="#78716c" listening={false} />

                {items.map((it) => {
                  const p = itemPreset(it.kind);
                  const selected = sel?.kind === "item" && sel.id === it.id;
                  const pick = () => { if (mode === "layout") setSel({ kind: "item", id: it.id }); };
                  return (
                    <Group key={it.id} x={it.x} y={it.y} rotation={it.rotation} draggable={canEdit && mode === "layout"} onClick={pick} onTap={pick}
                      onDragEnd={(e) => patchItem(it.id, { x: snap(e.target.x()), y: snap(e.target.y()) })}>
                      {p?.round
                        ? <Ellipse radiusX={it.w / 2} radiusY={it.h / 2} fill={p.color} stroke={selected ? "#f29e38" : "#57534e"} strokeWidth={selected ? 4 : 2} />
                        : <Rect width={it.w} height={it.h} offsetX={it.w / 2} offsetY={it.h / 2} fill={p?.color ?? "#f5f5f4"} stroke={selected ? "#f29e38" : "#57534e"} strokeWidth={selected ? 4 : 2} cornerRadius={4} />}
                      <Text text={it.label} width={Math.max(it.w, 80)} offsetX={Math.max(it.w, 80) / 2} offsetY={8} align="center" fontSize={Math.min(18, Math.max(10, it.h / 2.5))} fill="#292524" rotation={-it.rotation} listening={false} />
                    </Group>
                  );
                })}

                {tables.map((t) => {
                  const spec = specOf(t);
                  const sz = tableSize(t.shape, t.capacity, spec);
                  const seats = seatPositions(t.shape, t.capacity, spec);
                  const at = assignments.filter((a) => a.table_id === t.id);
                  const bySeat = seatMap(t, at);
                  const selected = sel?.kind === "table" && sel.id === t.id;
                  const stroke = overCap.has(t.id) ? "#dc2626" : selected ? "#f29e38" : "#2e1f3a";
                  const clickTable = () => { if (selGuest && mode === "seating") seat([selGuest], t.id); else setSel({ kind: "table", id: t.id }); };
                  return (
                    <Group key={t.id} x={t.x} y={t.y} rotation={t.rotation} draggable={canEdit && mode === "layout"}
                      onClick={clickTable} onTap={clickTable}
                      onDragEnd={(e) => patchTable(t.id, { x: snap(e.target.x()), y: snap(e.target.y()) })}>
                      {seats.map((p, i) => {
                        const gid = bySeat.get(i);
                        const g = gid ? guestById.get(gid) : undefined;
                        const isNew = !!gid && !!proposal?.added.has(gid);
                        const clickSeat = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
                          if (mode !== "seating") return;
                          e.cancelBubble = true;
                          if (g) { setSelGuest(g.id); setSel(null); } else if (selGuest) seat([selGuest], t.id, i);
                        };
                        return (
                          <Group key={i} x={p.x} y={p.y} rotation={-t.rotation} onClick={clickSeat} onTap={clickSeat}>
                            <Circle radius={SEAT_RADIUS} fill={g ? (isNew ? "#f29e38" : STATUS_COLOR[g.status]) : "#fff"}
                              stroke={selGuest && selGuest === gid ? "#f59e0b" : "#2e1f3a"} strokeWidth={selGuest === gid ? 4 : 1.5} />
                            {g && <Text text={initials(g.name)} fontSize={10} fill="#fff" fontStyle="bold" width={SEAT_RADIUS * 2} offsetX={SEAT_RADIUS} offsetY={5} align="center" listening={false} />}
                          </Group>
                        );
                      })}
                      {t.shape === "round"
                        ? <Circle radius={sz.radius} fill="#fff" stroke={stroke} strokeWidth={selected ? 4 : 2} />
                        : <Rect width={sz.width} height={sz.height} offsetX={sz.width / 2} offsetY={sz.height / 2} fill="#fff" stroke={stroke} strokeWidth={selected ? 4 : 2} cornerRadius={3} />}
                      <Group rotation={-t.rotation} listening={false}>
                        <Text text={t.label} width={160} offsetX={80} offsetY={t.shape === "round" ? 14 : 6} align="center" fontSize={t.shape === "round" ? Math.min(22, (sz.radius ?? 30) / 1.5) : 12} fontStyle="bold" fill="#2e1f3a" />
                        {t.shape === "round" && <Text text={`${at.length} of ${t.capacity}`} width={100} offsetX={50} offsetY={-8} align="center" fontSize={9} fill={overCap.has(t.id) ? "#dc2626" : "#78716c"} />}
                      </Group>
                    </Group>
                  );
                })}
              </Layer>
            </Stage>
          </div>
          <div className="absolute right-3 bottom-3 flex gap-1 rounded-full border border-stone-200 bg-white/95 p-1 shadow">
            <button className="h-8 w-8 rounded-full hover:bg-stone-100" onClick={() => zoom(0.85)} aria-label="Zoom out">−</button>
            <button className="h-8 rounded-full px-2 text-xs hover:bg-stone-100" onClick={() => fit()}>Fit</button>
            <button className="h-8 w-8 rounded-full hover:bg-stone-100" onClick={() => zoom(1.15)} aria-label="Zoom in">+</button>
            <button className={`h-8 rounded-full px-2 text-xs ${showGrid ? "bg-stone-900 text-white" : "hover:bg-stone-100"}`} onClick={() => setShowGrid((g) => !g)}>Grid</button>
          </div>
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </div>

        <aside className="space-y-3">
          {guest && (
            <Panel title={guest.name}>
              <p className="text-xs text-stone-500">{guest.household}{guest.side ? ` · ${guest.side}` : ""} · {guest.status === "yes" ? "Attending" : guest.status === "no" ? "Declined" : "Waiting"}</p>
              <div className="mt-2 flex flex-wrap gap-1 text-xs">
                {guest.meal && <span className="rounded-full bg-marigold/15 px-2 py-0.5 text-marigold-dark">{guest.meal}</span>}
                {guest.tags.map((t) => <span key={t} className="rounded-full bg-stone-100 px-2 py-0.5">{t}</span>)}
                {guest.needs.map((n) => <span key={n} className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">{needLabel(n)}</span>)}
              </div>
              {tableOf.has(guest.id) ? (
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span>Table <b>{tl(tableOf.get(guest.id)!)}</b></span>
                  {canEdit && <Button size="sm" variant="secondary" onClick={() => { unseat(guest.id); setSelGuest(null); }}>Unseat</Button>}
                </div>
              ) : <p className="mt-3 text-xs text-stone-600">Tap a table or an empty chair to seat {guest.name.split(" ")[0]}.</p>}
              {canEdit && <ConstraintForm guest={guest} guests={guests} onAdd={(kind, other) => run(async () => { const c = await addConstraint(eventId, kind, guest.id, other); setConstraints((cs) => [...cs, c]); })} />}
            </Panel>
          )}

          {table && (
            <Panel title={`Table ${table.label}`}>
              <div className="space-y-2 text-sm">
                <Input value={table.label} disabled={!canEdit} onChange={(e) => setTables((ts) => ts.map((t) => (t.id === table.id ? { ...t, label: e.target.value } : t)))}
                  onBlur={(e) => patchTable(table.id, { label: e.target.value || "Table" })} />
                <Select value={table.preset ?? ""} disabled={!canEdit} onChange={(e) => {
                  const p = tablePreset(e.target.value);
                  if (p) patchTable(table.id, { preset: p.id, shape: p.shape as TableShape, capacity: p.capacity, size_in: p.sizeIn, one_sided: !!p.oneSided });
                }}>
                  {!table.preset && <option value="">Custom</option>}
                  {TABLE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </Select>
                <label className="flex items-center justify-between gap-2 text-xs text-stone-600">Chairs
                  <Input type="number" min={1} max={40} className="w-20" value={table.capacity} disabled={!canEdit}
                    onChange={(e) => patchTable(table.id, { capacity: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })} />
                </label>
                {canEdit && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" onClick={() => patchTable(table.id, { rotation: (table.rotation + 45) % 360 })}>Rotate</Button>
                    <Button size="sm" variant="secondary" onClick={() => newTable({ id: table.preset ?? "", label: "", shape: table.shape, capacity: table.capacity, sizeIn: table.size_in ?? 60, oneSided: table.one_sided })}>Duplicate</Button>
                    <Button size="sm" variant="danger" onClick={() => {
                      if (!confirm(`Delete table ${table.label}? Its guests go back to Unseated.`)) return;
                      setTables((ts) => ts.filter((t) => t.id !== table.id)); setAssignments((a) => a.filter((x) => x.table_id !== table.id)); setSel(null);
                      run(() => deleteTable(eventId, table.id));
                    }}>Delete</Button>
                  </div>
                )}
                <ul className="divide-y divide-stone-100 border-t border-stone-100 pt-1">
                  {[...seatMap(table, assignments.filter((a) => a.table_id === table.id))].sort((a, b) => a[0] - b[0]).map(([i, gid]) => (
                    <li key={gid} className="flex items-center justify-between gap-2 py-1">
                      <span className="w-5 text-xs text-stone-400">{i + 1}</span>
                      <span className="flex-1 truncate">{gn(gid)}</span>
                      {guestById.get(gid)?.meal && <span className="text-[10px] text-marigold-dark">{guestById.get(gid)?.meal}</span>}
                      {canEdit && <button className="text-xs text-red-700" onClick={() => unseat(gid)}>✕</button>}
                    </li>
                  ))}
                </ul>
              </div>
            </Panel>
          )}

          {item && (
            <Panel title={item.label}>
              <div className="space-y-2 text-sm">
                <Input value={item.label} disabled={!canEdit} onChange={(e) => setItems((xs) => xs.map((x) => (x.id === item.id ? { ...x, label: e.target.value } : x)))}
                  onBlur={(e) => patchItem(item.id, { label: e.target.value || "Item" })} />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-stone-600">Width (ft)<Input type="number" step={0.5} min={1} value={pxToFt(item.w)} disabled={!canEdit} onChange={(e) => patchItem(item.id, { w: ftToPx(Math.max(0.5, Number(e.target.value) || 1)) })} /></label>
                  <label className="text-xs text-stone-600">Depth (ft)<Input type="number" step={0.5} min={1} value={pxToFt(item.h)} disabled={!canEdit} onChange={(e) => patchItem(item.id, { h: ftToPx(Math.max(0.5, Number(e.target.value) || 1)) })} /></label>
                </div>
                {canEdit && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="secondary" onClick={() => patchItem(item.id, { rotation: (item.rotation + 90) % 360 })}>Rotate</Button>
                    <Button size="sm" variant="danger" onClick={() => { setItems((xs) => xs.filter((x) => x.id !== item.id)); setSel(null); run(() => deleteItem(eventId, item.id)); }}>Delete</Button>
                  </div>
                )}
              </div>
            </Panel>
          )}

          {!table && !item && !guest && (
            <Panel title="The room">
              <div className="space-y-2 text-sm">
                <Input value={layout.name} disabled={!canEdit} onChange={(e) => setLayout((l) => ({ ...l, name: e.target.value }))} onBlur={(e) => patchLayout({ name: e.target.value || "Main hall" })} />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-stone-600">Width (ft)<Input type="number" min={10} max={400} defaultValue={pxToFt(layout.width)} disabled={!canEdit} onBlur={(e) => patchLayout({ width: ftToPx(Math.max(10, Number(e.target.value) || 10)) })} /></label>
                  <label className="text-xs text-stone-600">Length (ft)<Input type="number" min={10} max={400} defaultValue={pxToFt(layout.height)} disabled={!canEdit} onBlur={(e) => patchLayout({ height: ftToPx(Math.max(10, Number(e.target.value) || 10)) })} /></label>
                </div>
                <p className="text-xs text-stone-500">{totalSeats} chairs for {seatable.length} guests who haven&apos;t declined{totalSeats < seatable.length ? ` — ${seatable.length - totalSeats} short` : ""}.</p>
                {canEdit && assignments.length > 0 && !proposal && (
                  <Button size="sm" variant="danger" onClick={() => { if (confirm("Unseat everyone? Tables stay where they are.")) { setAssignments([]); run(() => clearSeats(eventId, layout.id)); } }}>Clear all seats</Button>
                )}
              </div>
            </Panel>
          )}

          <Panel title={`To check (${warnings.length})`}>
            {warnings.length === 0 ? <p className="text-xs text-stone-500">All good.</p> : (
              <ul className="space-y-1 text-xs text-amber-800">{warnings.map((w, i) => <li key={i}>⚠ {warnText(w)}</li>)}</ul>
            )}
            {constraints.length > 0 && (
              <>
                <div className="mt-3 mb-1 text-xs font-semibold text-stone-700">Rules</div>
                <ul className="space-y-1 text-xs">
                  {constraints.map((c) => (
                    <li key={c.id} className="flex justify-between gap-1">
                      <span>{gn(c.guest_a)} {c.kind === "together" ? "sits with" : "kept apart from"} {gn(c.guest_b)}</span>
                      {canEdit && <button className="text-red-700" onClick={() => { setConstraints((cs) => cs.filter((x) => x.id !== c.id)); run(() => deleteConstraint(eventId, c.id)); }}>✕</button>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>

          {canEdit && (
            <Panel title="Share with vendors">
              <div className="flex items-center justify-between text-sm">Vendor link
                <Toggle on={layout.share_enabled} onChange={(v) => patchLayout({ share_enabled: v })} />
              </div>
              {layout.share_enabled && (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between text-xs text-stone-600">Include names by table
                    <Toggle on={layout.share_seating} onChange={(v) => patchLayout({ share_seating: v })} />
                  </div>
                  <div className="flex gap-1">
                    <Input readOnly value={shareUrl} className="text-xs" onFocus={(e) => e.target.select()} />
                    <Button size="sm" variant="secondary" onClick={() => navigator.clipboard.writeText(shareUrl)}>Copy</Button>
                  </div>
                  <button className="text-xs text-red-700" onClick={() => { if (confirm("Every link sent so far stops working. Continue?")) run(async () => { const token = await resetShareLink(eventId, layout.id); setLayout((l) => ({ ...l, share_token: token, share_enabled: false })); }); }}>
                    Turn off &amp; reset link
                  </button>
                </div>
              )}
            </Panel>
          )}
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-stone-200 bg-white p-4"><h3 className="mb-2 truncate text-sm font-semibold">{title}</h3>{children}</section>;
}

function ConstraintForm({ guest, guests, onAdd }: { guest: EditorGuest; guests: EditorGuest[]; onAdd: (k: "together" | "apart", other: string) => void }) {
  const [kind, setKind] = useState<"together" | "apart">("apart");
  const [other, setOther] = useState("");
  return (
    <div className="mt-3 space-y-1 border-t border-stone-100 pt-2">
      <div className="text-xs font-medium">Add a rule</div>
      <Select value={kind} onChange={(e) => setKind(e.target.value as "together" | "apart")}><option value="apart">Keep apart from</option><option value="together">Seat with</option></Select>
      <Select value={other} onChange={(e) => setOther(e.target.value)}>
        <option value="">Choose a guest…</option>
        {guests.filter((g) => g.id !== guest.id).sort((a, b) => a.name.localeCompare(b.name)).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
      </Select>
      <Button size="sm" variant="secondary" disabled={!other} onClick={() => { onAdd(kind, other); setOther(""); }}>Add rule</Button>
    </div>
  );
}
