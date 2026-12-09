import { itemPreset, PX_PER_FT, seatPositions, SEAT_RADIUS, tableSize } from "@/lib/seating/geometry";
import type { LayoutItemRow, SeatingTableRow } from "@/lib/types";

/** Static, to-scale floor plan used for print and vendor links. */
export function FloorPlanSvg({ width, height, tables, items, seated, initialsOf }: {
  width: number;
  height: number;
  tables: SeatingTableRow[];
  items: LayoutItemRow[];
  seated?: Map<string, number>; // table id -> seated count
  initialsOf?: Map<string, string[]>; // table id -> initials by seat
}) {
  const pad = 40;
  const lines = [];
  for (let x = 0; x <= width; x += PX_PER_FT * 5) lines.push(<line key={`x${x}`} x1={x} y1={0} x2={x} y2={height} stroke="#f1f0ee" />);
  for (let y = 0; y <= height; y += PX_PER_FT * 5) lines.push(<line key={`y${y}`} x1={0} y1={y} x2={width} y2={y} stroke="#f1f0ee" />);
  return (
    <svg viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`} className="h-auto w-full" fontFamily="Inter, sans-serif">
      <rect x={0} y={0} width={width} height={height} fill="#fff" />
      {lines}
      <rect x={0} y={0} width={width} height={height} fill="none" stroke="#1c1917" strokeWidth={4} />
      <text x={width / 2} y={-14} textAnchor="middle" fontSize={16} fill="#78716c">{Math.round(width / PX_PER_FT)} ft</text>
      <text x={-14} y={height / 2} textAnchor="middle" fontSize={16} fill="#78716c" transform={`rotate(-90 ${-14} ${height / 2})`}>{Math.round(height / PX_PER_FT)} ft</text>
      {items.map((it) => {
        const p = itemPreset(it.kind);
        return (
          <g key={it.id} transform={`translate(${it.x} ${it.y}) rotate(${it.rotation})`}>
            {p?.round
              ? <ellipse rx={it.w / 2} ry={it.h / 2} fill={p.color} stroke="#57534e" strokeWidth={2} />
              : <rect x={-it.w / 2} y={-it.h / 2} width={it.w} height={it.h} rx={4} fill={p?.color ?? "#f5f5f4"} stroke="#57534e" strokeWidth={2} />}
            <text textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(16, Math.max(9, it.h / 2.5))} fill="#292524" transform={`rotate(${-it.rotation})`}>{it.label}</text>
          </g>
        );
      })}
      {tables.map((t) => {
        const spec = { sizeIn: t.size_in, oneSided: t.one_sided };
        const s = tableSize(t.shape, t.capacity, spec);
        const seats = seatPositions(t.shape, t.capacity, spec);
        const ini = initialsOf?.get(t.id) ?? [];
        return (
          <g key={t.id} transform={`translate(${t.x} ${t.y}) rotate(${t.rotation})`}>
            {seats.map((p, i) => (
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={SEAT_RADIUS} fill={ini[i] ? "#1c1917" : "#fff"} stroke="#1c1917" strokeWidth={1.5} />
                {ini[i] && <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={700} fill="#fff">{ini[i]}</text>}
              </g>
            ))}
            {t.shape === "round"
              ? <circle r={s.radius} fill="#fff" stroke="#1c1917" strokeWidth={2} />
              : <rect x={-s.width / 2} y={-s.height / 2} width={s.width} height={s.height} rx={3} fill="#fff" stroke="#1c1917" strokeWidth={2} />}
            <g transform={`rotate(${-t.rotation})`}>
              <text textAnchor="middle" y={seated ? -2 : 4} fontSize={t.shape === "round" ? Math.min(22, (s.radius ?? 20) / 1.6) : 12} fontWeight={600} fill="#1c1917">{t.label}</text>
              {seated && <text textAnchor="middle" y={12} fontSize={9} fill="#78716c">{seated.get(t.id) ?? 0} of {t.capacity}</text>}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** Rental inventory for vendors: counts of each table type and room item. */
export function inventory(tables: SeatingTableRow[], items: LayoutItemRow[]) {
  const rows = new Map<string, number>();
  const bump = (k: string) => rows.set(k, (rows.get(k) ?? 0) + 1);
  for (const t of tables) {
    const kind = t.size_in
      ? t.shape === "round" ? `Round ${t.size_in}" table` : t.shape === "square" ? `Square ${t.size_in}" table` : t.one_sided ? `${Math.round(t.size_in / 12)} ft head table` : `${Math.round(t.size_in / 12)} ft banquet table`
      : `${t.shape === "rect" ? "Rectangle" : t.shape === "round" ? "Round" : "Square"} table (${t.capacity})`;
    bump(kind);
  }
  const chairs = tables.reduce((a, t) => a + t.capacity, 0);
  for (const it of items) bump(itemPreset(it.kind)?.label ?? it.label);
  return { rows: [...rows].sort((a, b) => a[0].localeCompare(b[0])), chairs };
}
