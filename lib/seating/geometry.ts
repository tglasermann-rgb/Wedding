import type { TableShape } from "../types";

/** Floor plans are drawn to scale: 20 canvas units per foot. */
export const PX_PER_FT = 20;
export const PX_PER_IN = PX_PER_FT / 12;
export const ftToPx = (ft: number) => Math.round(ft * PX_PER_FT);
export const pxToFt = (px: number) => Math.round((px / PX_PER_FT) * 10) / 10;

/** A chair is roughly 18" wide. */
export const SEAT_RADIUS = Math.round(9 * PX_PER_IN);
const SEAT_GAP = 6;
const SEAT_PITCH = SEAT_RADIUS * 2 + SEAT_GAP;
const BANQUET_DEPTH_IN = 30;

export interface TableSize { width: number; height: number; radius?: number }
export interface Point { x: number; y: number }
export interface TableSpec { sizeIn?: number | null; oneSided?: boolean }

/**
 * Size of the table top. With `sizeIn` the table is drawn to scale (diameter for
 * rounds, side for squares, length for banquets); otherwise it grows to fit its seats.
 */
export function tableSize(shape: TableShape, capacity: number, spec: TableSpec = {}): TableSize {
  const real = spec.sizeIn ? spec.sizeIn * PX_PER_IN : null;
  if (shape === "round") {
    const ring = Math.max((capacity * SEAT_PITCH) / (2 * Math.PI), 40);
    const radius = real ? Math.round(real / 2) : Math.round(ring - SEAT_RADIUS - 4);
    return { width: radius * 2, height: radius * 2, radius };
  }
  if (shape === "square") {
    const side = real ? Math.round(real) : Math.max(Math.ceil(capacity / 4) * SEAT_PITCH, 70);
    return { width: side, height: side };
  }
  const height = Math.round(BANQUET_DEPTH_IN * PX_PER_IN);
  if (real) return { width: Math.round(real), height };
  if (spec.oneSided) return { width: Math.max(capacity * SEAT_PITCH, 60), height };
  const ends = capacity >= 6 ? 2 : 0;
  const perLong = Math.ceil((capacity - ends) / 2);
  return { width: Math.max(perLong * SEAT_PITCH, 80), height: Math.max(height, 50) };
}

function along(count: number, length: number): number[] {
  if (count <= 0) return [];
  const step = length / count;
  return Array.from({ length: count }, (_, i) => -length / 2 + step * (i + 0.5));
}

/** Seat centres relative to the table centre (unrotated), clockwise from the top. */
export function seatPositions(shape: TableShape, capacity: number, spec: TableSpec = {}): Point[] {
  const size = tableSize(shape, capacity, spec);
  const off = SEAT_RADIUS + 4;
  if (shape === "round") {
    const r = (size.radius ?? size.width / 2) + off;
    return Array.from({ length: capacity }, (_, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / capacity;
      return { x: Math.round(r * Math.cos(a)), y: Math.round(r * Math.sin(a)) };
    });
  }
  const hw = size.width / 2, hh = size.height / 2;
  if (shape === "square") {
    const base = Math.floor(capacity / 4), extra = capacity % 4;
    const counts = [0, 1, 2, 3].map((s) => base + (s < extra ? 1 : 0));
    const pts: Point[] = [];
    along(counts[0], size.width).forEach((x) => pts.push({ x, y: -hh - off }));
    along(counts[1], size.height).forEach((y) => pts.push({ x: hw + off, y }));
    along(counts[2], size.width).reverse().forEach((x) => pts.push({ x, y: hh + off }));
    along(counts[3], size.height).reverse().forEach((y) => pts.push({ x: -hw - off, y }));
    return pts;
  }
  // Head and sweetheart tables: everyone on one side, facing the room.
  if (spec.oneSided) return along(capacity, size.width).map((x) => ({ x, y: -hh - off }));
  const ends = capacity >= 6 ? 2 : 0;
  const long = capacity - ends;
  const top = Math.ceil(long / 2), bottom = long - top;
  const pts: Point[] = [];
  along(top, size.width).forEach((x) => pts.push({ x, y: -hh - off }));
  if (ends) pts.push({ x: hw + off, y: 0 });
  along(bottom, size.width).reverse().forEach((x) => pts.push({ x, y: hh + off }));
  if (ends) pts.push({ x: -hw - off, y: 0 });
  return pts;
}

/** Radius that contains a table and its chairs, for hit-testing and spacing. */
export function tableReach(shape: TableShape, capacity: number, spec: TableSpec = {}) {
  const s = tableSize(shape, capacity, spec);
  return Math.max(s.width, s.height) / 2 + SEAT_RADIUS * 2 + 4;
}

export interface TablePreset { id: string; label: string; shape: TableShape; capacity: number; sizeIn: number; oneSided?: boolean; name?: string }

/** Standard rental sizes. */
export const TABLE_PRESETS: TablePreset[] = [
  { id: "round48", label: 'Round 48"', shape: "round", capacity: 6, sizeIn: 48 },
  { id: "round60", label: 'Round 60"', shape: "round", capacity: 8, sizeIn: 60 },
  { id: "round66", label: 'Round 66"', shape: "round", capacity: 10, sizeIn: 66 },
  { id: "round72", label: 'Round 72"', shape: "round", capacity: 12, sizeIn: 72 },
  { id: "square36", label: 'Square 36"', shape: "square", capacity: 4, sizeIn: 36 },
  { id: "square60", label: 'Square 60"', shape: "square", capacity: 8, sizeIn: 60 },
  { id: "banquet6", label: "Banquet 6 ft", shape: "rect", capacity: 6, sizeIn: 72 },
  { id: "banquet8", label: "Banquet 8 ft", shape: "rect", capacity: 8, sizeIn: 96 },
  { id: "head", label: "Head table", shape: "rect", capacity: 10, sizeIn: 192, oneSided: true, name: "Head table" },
  { id: "sweetheart", label: "Sweetheart", shape: "rect", capacity: 2, sizeIn: 48, oneSided: true, name: "Sweetheart" },
];

export interface ItemPreset { kind: string; label: string; wFt: number; hFt: number; round?: boolean; color: string }

/** Everything in the room that isn't a seated table. */
export const ITEM_PRESETS: ItemPreset[] = [
  { kind: "dance_floor", label: "Dance floor", wFt: 16, hFt: 16, color: "#e0e7ff" },
  { kind: "stage", label: "Stage", wFt: 16, hFt: 8, color: "#ede9fe" },
  { kind: "dj", label: "DJ", wFt: 6, hFt: 3, color: "#e7e5e4" },
  { kind: "bar", label: "Bar", wFt: 8, hFt: 3, color: "#dcfce7" },
  { kind: "buffet", label: "Buffet", wFt: 8, hFt: 2.5, color: "#fef3c7" },
  { kind: "cake", label: "Cake", wFt: 3, hFt: 3, round: true, color: "#fce7f3" },
  { kind: "gifts", label: "Gifts & cards", wFt: 6, hFt: 2.5, color: "#f5f5f4" },
  { kind: "cocktail", label: 'Cocktail 30"', wFt: 2.5, hFt: 2.5, round: true, color: "#f5f5f4" },
  { kind: "photo_booth", label: "Photo booth", wFt: 8, hFt: 8, color: "#fae8ff" },
  { kind: "lounge", label: "Lounge", wFt: 10, hFt: 6, color: "#f0fdfa" },
  { kind: "entrance", label: "Entrance", wFt: 6, hFt: 1, color: "#bbf7d0" },
  { kind: "exit", label: "Exit", wFt: 4, hFt: 1, color: "#fecaca" },
];

export const itemPreset = (kind: string) => ITEM_PRESETS.find((p) => p.kind === kind);
export const tablePreset = (id: string | null) => TABLE_PRESETS.find((p) => p.id === id);
