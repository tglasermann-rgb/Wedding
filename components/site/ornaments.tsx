/*
 * Hand-drawn ornaments for the Riviera, Heirloom, Desert Boho, Rosé and Paradise
 * templates. Pure inline SVG coloured through the site's CSS variables, so every
 * palette (and custom colours) recolours them. Organic shapes (palm fronds,
 * laurel, pampas) are generated once at module load from a few curves.
 */
import type { CSSProperties } from "react";

const r1 = (n: number) => Math.round(n * 10) / 10;
type Pt = [number, number];
const quad = (p0: Pt, p1: Pt, p2: Pt, t: number): Pt => [
  (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
  (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
];
const quadTan = (p0: Pt, p1: Pt, p2: Pt, t: number): Pt => {
  const x = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const y = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
const rot = ([x, y]: Pt, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
};
/** A slim leaf from `b` along direction `d`, bowed to one side. */
function leaf(b: Pt, d: Pt, len: number, w: number, bow = 0.25): string {
  const tip: Pt = [b[0] + d[0] * len, b[1] + d[1] * len];
  const n: Pt = [-d[1], d[0]];
  const m: Pt = [b[0] + d[0] * len * 0.5, b[1] + d[1] * len * 0.5];
  const c1: Pt = [m[0] + n[0] * w * (1 + bow), m[1] + n[1] * w * (1 + bow)];
  const c2: Pt = [m[0] - n[0] * w * (1 - bow), m[1] - n[1] * w * (1 - bow)];
  return `M${r1(b[0])} ${r1(b[1])}Q${r1(c1[0])} ${r1(c1[1])} ${r1(tip[0])} ${r1(tip[1])}Q${r1(c2[0])} ${r1(c2[1])} ${r1(b[0])} ${r1(b[1])}Z`;
}

/* ---------------- Paradise: palm frond ---------------- */
const PALM_RIB: [Pt, Pt, Pt] = [[20, 300], [70, 120], [290, 40]];
const PALM = (() => {
  const out: string[] = [];
  for (let t = 0.1; t <= 0.985; t += 0.034) {
    const b = quad(...PALM_RIB, t);
    const d = quadTan(...PALM_RIB, t);
    const len = 22 + 92 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.8 * (1 - t * 0.35);
    for (const side of [-1, 1]) {
      const droop = side === 1 ? 52 : -40;
      out.push(leaf(b, rot(d, droop + side * t * 14), len * (side === 1 ? 1 : 0.82), len * 0.07, side * 0.4));
    }
  }
  return out.join("");
})();
const PALM_STEM = `M${PALM_RIB[0].join(" ")}Q${PALM_RIB[1].join(" ")} ${PALM_RIB[2].join(" ")}`;

/**
 * A palm frond. By default its stem rises from the bottom-left; `turn` rotates the
 * drawing (degrees, inside the SVG) and `flip` mirrors it, so CSS only positions it.
 */
export function PalmFrond({ className = "", style, color = "var(--site-accent)", turn = 0, flip }: { className?: string; style?: CSSProperties; color?: string; turn?: number; flip?: boolean }) {
  return (
    <svg viewBox="0 0 320 320" overflow="visible" className={className} style={style} aria-hidden>
      <g transform={`${flip ? "translate(320 0) scale(-1 1) " : ""}rotate(${turn} 160 160)`}>
        <path d={PALM} fill={color} />
        <path d={PALM_STEM} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** A small fan of fronds over a wave, for section headings. */
export function PalmCrown({ className = "" }: { className?: string }) {
  const frond = (deg: number, s: number, flip = false) => (
    <g key={`${deg}${flip}`} transform={`translate(60 46) ${flip ? "scale(-1 1) " : ""}rotate(${deg + 44}) scale(${s}) translate(-20 -300)`}>
      <path d={PALM} fill="var(--site-accent)" />
      <path d={PALM_STEM} fill="none" stroke="var(--site-accent)" strokeWidth="5" />
    </g>
  );
  return (
    <svg viewBox="0 0 120 64" className={className} aria-hidden>
      {frond(-62, 0.13)}{frond(-62, 0.13, true)}{frond(-20, 0.15)}{frond(-20, 0.15, true)}{frond(-92, 0.1)}
      <path d="M22 58 C34 52 46 52 60 58 S86 64 98 58" fill="none" stroke="var(--site-accent)" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

/** Layered ocean waves; `fill` is the colour of what comes next. */
export function Waves({ className = "", fill = "var(--site-bg)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className={className} aria-hidden>
      <path d="M0 64 C180 22 360 22 540 58 S900 104 1080 66 S1340 22 1440 44 V120 H0Z" fill="color-mix(in oklab, var(--site-accent) 22%, transparent)" />
      <path d="M0 84 C200 46 380 50 560 80 S920 118 1100 86 S1350 52 1440 70 V120 H0Z" fill={fill} />
    </svg>
  );
}

export function WaveLine({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 14" className={className} fill="none" stroke="var(--site-accent)" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <path d="M2 7 C8 1 14 1 20 7 S32 13 38 7 S50 1 56 7 S68 13 78 7" />
    </svg>
  );
}

/* ---------------- Riviera: majolica tiles & lemons ---------------- */
const LEMON = "#efc53f";
/** One 40×40 hand-painted tile; repeats seamlessly. */
function TileArt() {
  const light = "color-mix(in oklab, var(--site-accent) 32%, var(--site-bg))";
  return (
    <>
      <rect width="40" height="40" fill="color-mix(in oklab, var(--site-bg) 70%, white)" />
      {[[0, 0], [40, 0], [0, 40], [40, 40]].map(([x, y]) => (
        <g key={`${x}${y}`}>
          <circle cx={x} cy={y} r="9.5" fill="var(--site-accent)" />
          <circle cx={x} cy={y} r="4.2" fill={LEMON} />
        </g>
      ))}
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a} 20 20)`}>
          <path d="M20 20 C15 15 16 8 20 5.5 C24 8 25 15 20 20Z" fill={light} stroke="var(--site-accent)" strokeWidth=".8" />
          <path d="M20 20 L29.5 10.5" stroke="var(--site-accent)" strokeWidth=".9" strokeLinecap="round" />
          <circle cx="30.5" cy="9.5" r="1.3" fill="var(--site-accent)" />
        </g>
      ))}
      <circle cx="20" cy="20" r="3.6" fill="var(--site-accent)" />
      <circle cx="20" cy="20" r="1.4" fill={LEMON} />
    </>
  );
}
/** A strip (or any box) filled with repeating tiles. `size` is the tile edge in px. */
export function Tiles({ className = "", size = 40, style }: { className?: string; size?: number; style?: CSSProperties }) {
  const id = `rv-tile-${size}`;
  return (
    <svg className={className} style={style} aria-hidden>
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <g transform={`scale(${size / 40})`}><TileArt /></g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
/** Tile band with a painted rule on each side. */
export function TileBand({ className = "", size = 28 }: { className?: string; size?: number }) {
  return (
    <div className={className} style={{ height: size + 8, borderBlock: "2px solid var(--site-accent)", padding: "2px 0", background: "var(--site-bg)" }} aria-hidden>
      <Tiles size={size} className="block h-full w-full" />
    </div>
  );
}
/** A single tile, set on its point, for section headings. */
export function TileMedallion({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-6 -6 52 52" className={className} aria-hidden>
      <g transform="rotate(45 20 20)">
        <clipPath id="rv-med"><rect width="40" height="40" rx="2" /></clipPath>
        <g clipPath="url(#rv-med)"><TileArt /></g>
        <rect width="40" height="40" rx="2" fill="none" stroke="var(--site-accent)" strokeWidth="1.5" />
      </g>
    </svg>
  );
}

export function LemonSprig({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const green = "color-mix(in oklab, #4f7a34 85%, var(--site-accent))";
  const lemon = (x: number, y: number, a: number, s = 1) => (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <path d="M-24 0 C-24 -13 -12 -19 0 -19 C12 -19 24 -13 24 0 C24 13 12 19 0 19 C-12 19 -24 13 -24 0Z" fill={LEMON} />
      <path d="M-24 0 L-29 -1 L-24 3Z M24 0 L29 1 L24 -3Z" fill={LEMON} />
      <ellipse cx="-6" cy="-8" rx="10" ry="4.5" fill="#f9e38c" transform="rotate(-12)" />
      <path d="M-20 8 C-8 16 10 15 20 7" fill="none" stroke="#d9a923" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
  const lf = (x: number, y: number, a: number, s = 1) => (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <path d="M0 0 C12 -14 38 -14 52 0 C38 13 12 13 0 0Z" fill={green} />
      <path d="M2 0 H48" stroke="color-mix(in oklab, #4f7a34 50%, white)" strokeWidth="1.1" />
    </g>
  );
  return (
    <svg viewBox="0 0 200 160" className={className} style={style} aria-hidden>
      <path d="M8 30 C60 40 100 60 150 110" fill="none" stroke="#6b5130" strokeWidth="3" strokeLinecap="round" />
      {lf(40, 36, -25)}{lf(62, 46, 40, .9)}{lf(96, 62, -10, 1.05)}{lf(118, 82, 70, .85)}{lf(20, 32, 30, .7)}
      {lemon(132, 122, 35, 1.05)}{lemon(84, 98, 75, .9)}
      {lf(150, 108, -20, .8)}
    </svg>
  );
}

/* ---------------- Heirloom: flourishes, laurel, deckled paper ---------------- */
export function Flourish({ className = "" }: { className?: string }) {
  const half = "M88 12 C76 12 70 4 58 4 C46 4 43 15 51 16 C57 17 58 9 53 9 M58 4 C66 4 70 18 82 18 M44 12 H10 M8 12 m-2.5 0 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0";
  return (
    <svg viewBox="0 0 200 24" className={className} fill="none" stroke="var(--site-accent)" strokeWidth="1.2" strokeLinecap="round" aria-hidden>
      <path d={half} />
      <path d={half} transform="translate(200 0) scale(-1 1)" />
      <path d="M100 3 C104 7 107 9 107 12 C107 15 104 17 100 21 C96 17 93 15 93 12 C93 9 96 7 100 3Z" fill="var(--site-accent)" />
      <circle cx="91" cy="12" r="1.4" fill="var(--site-accent)" /><circle cx="109" cy="12" r="1.4" fill="var(--site-accent)" />
    </svg>
  );
}

const LAUREL = (() => {
  const cx = 100, cy = 100, rx = 88, ry = 98;
  const leaves: string[] = [];
  const stems: string[] = [];
  for (const dir of [1, -1]) {
    const a0 = 90 + dir * 8, a1 = 90 + dir * 128;
    const P = (deg: number): Pt => [cx + rx * Math.cos((deg * Math.PI) / 180), cy + ry * Math.sin((deg * Math.PI) / 180)];
    const s = P(a0), e = P(a1);
    stems.push(`M${r1(s[0])} ${r1(s[1])}A${rx} ${ry} 0 0 ${dir === 1 ? 1 : 0} ${r1(e[0])} ${r1(e[1])}`);
    for (let k = 0; k < 13; k++) {
      const deg = a0 + (a1 - a0) * (k / 12.5);
      const b = P(deg);
      const tan = rot([Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)], 90 * dir);
      const len = 17 - k * 0.55;
      leaves.push(leaf(b, rot(tan, 38), len, len * 0.24));
      leaves.push(leaf(b, rot(tan, -38), len, len * 0.24));
    }
  }
  return { leaves: leaves.join(""), stems: stems.join("") };
})();
/** Laurel branches hugging the bottom of an oval portrait. */
export function Laurel({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-10 -10 220 230" className={className} aria-hidden>
      <path d={LAUREL.stems} fill="none" stroke="var(--site-accent)" strokeWidth="1.4" />
      <path d={LAUREL.leaves} fill="color-mix(in oklab, var(--site-accent) 75%, var(--site-bg))" />
    </svg>
  );
}

/** Rough, torn-paper edge for whatever box uses `filter: url(#hl-deckle)`. */
export function DeckleFilter() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <filter id="hl-deckle" x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency=".04" numOctaves="4" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/* ---------------- Desert Boho: rainbow arcs, pampas, sun ---------------- */
const RAINBOW = [
  "var(--site-accent)",
  "color-mix(in oklab, var(--site-accent) 62%, var(--site-bg))",
  "color-mix(in oklab, var(--site-accent) 55%, var(--site-fg))",
  "color-mix(in oklab, var(--site-accent) 30%, var(--site-bg))",
];
export function Rainbow({ className = "", bands = 4 }: { className?: string; bands?: number }) {
  return (
    <svg viewBox="0 0 100 52" className={className} fill="none" strokeWidth="7.5" aria-hidden>
      {RAINBOW.slice(0, bands).map((c, i) => {
        const r = 45 - i * 9;
        return <path key={i} d={`M${50 - r} 52 A${r} ${r} 0 0 1 ${50 + r} 52`} stroke={c} />;
      })}
    </svg>
  );
}

const PAMPAS = (() => {
  const strokes: string[] = [];
  const stems: string[] = [];
  const plume = (p0: Pt, p1: Pt, p2: Pt, size: number) => {
    stems.push(`M${p0.join(" ")}Q${p1.join(" ")} ${p2.join(" ")}`);
    for (let t = 0.42; t <= 1; t += 0.012) {
      const b = quad(p0, p1, p2, t);
      const d = quadTan(p0, p1, p2, t);
      const k = (t - 0.42) / 0.58;
      const len = size * (0.35 + Math.sin(Math.PI * Math.min(1, k * 1.25)) * 0.9) * (1 - k * 0.45);
      for (const side of [-1, 1]) {
        const dd = rot(d, side * (22 + ((t * 977) % 1) * 14));
        strokes.push(`M${r1(b[0])} ${r1(b[1])}q${r1(dd[0] * len * 0.5 - dd[1] * side * 3)} ${r1(dd[1] * len * 0.5 + dd[0] * side * 3)} ${r1(dd[0] * len)} ${r1(dd[1] * len)}`);
      }
    }
  };
  plume([60, 300], [56, 160], [30, 30], 26);
  plume([64, 300], [80, 170], [118, 64], 22);
  plume([58, 300], [40, 200], [4, 120], 18);
  return { strokes: strokes.join(""), stems: stems.join("") };
})();
export function Pampas({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const c = "color-mix(in oklab, var(--site-accent) 38%, var(--site-bg))";
  return (
    <svg viewBox="0 0 140 300" className={className} style={style} fill="none" strokeLinecap="round" aria-hidden>
      <path d={PAMPAS.strokes} stroke={c} strokeWidth="1.3" opacity=".9" />
      <path d={PAMPAS.stems} stroke="color-mix(in oklab, var(--site-accent) 55%, var(--site-fg))" strokeWidth="1.6" />
    </svg>
  );
}

export function SunBurst({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="20" cy="20" r="7" fill="var(--site-accent)" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M20 3 V9" stroke="var(--site-accent)" strokeWidth="1.6" strokeLinecap="round" transform={`rotate(${i * 30} 20 20)`} />
      ))}
    </svg>
  );
}

/* ---------------- Rosé: soft blooms ---------------- */
const PETAL = "M0 0 C-15 -9 -15 -33 0 -38 C15 -33 15 -9 0 0Z";
function Bloom({ x, y, s, turn = 0 }: { x: number; y: number; s: number; turn?: number }) {
  const ring = (n: number, k: number, fill: string, off: number) =>
    Array.from({ length: n }, (_, i) => <path key={i} d={PETAL} transform={`rotate(${off + (360 / n) * i}) scale(${k})`} fill={fill} stroke="color-mix(in oklab, var(--site-accent) 70%, var(--site-fg))" strokeWidth={0.7 / k} strokeOpacity=".45" />);
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
      {ring(7, 1, "color-mix(in oklab, var(--site-accent) 24%, var(--site-bg))", 0)}
      {ring(6, 0.72, "color-mix(in oklab, var(--site-accent) 40%, var(--site-bg))", 25)}
      {ring(5, 0.46, "color-mix(in oklab, var(--site-accent) 62%, var(--site-bg))", 10)}
      <path d="M0 -6 C5 -6 6 2 0 3 C-4 3 -4 -2 0 -2" fill="none" stroke="color-mix(in oklab, var(--site-accent) 60%, var(--site-fg))" strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}
const SAGE = "color-mix(in oklab, #8fa58a 80%, var(--site-accent))";
function RoseLeaf({ x, y, a, s = 1 }: { x: number; y: number; a: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
      <path d="M0 0 C10 -14 36 -16 54 0 C36 15 10 13 0 0Z" fill={SAGE} opacity=".85" />
      <path d="M3 0 C20 -2 36 -1 50 0" fill="none" stroke="color-mix(in oklab, #8fa58a 55%, white)" strokeWidth="1" />
    </g>
  );
}
/** A loose corner arrangement: blooms, leaves, buds and sprigs. */
export function FloralCluster({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const sprig = "color-mix(in oklab, var(--site-accent) 45%, var(--site-fg))";
  return (
    <svg viewBox="0 0 260 220" className={className} style={style} aria-hidden>
      <g fill="none" stroke={sprig} strokeWidth="1.1" strokeLinecap="round" opacity=".7">
        <path d="M120 110 C150 80 190 60 240 52" /><path d="M110 120 C110 160 96 190 70 214" /><path d="M100 100 C70 80 50 50 44 12" />
      </g>
      {[[240, 52], [214, 58], [190, 64], [70, 214], [86, 196], [44, 12], [50, 34]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 4 : 2.6} fill="color-mix(in oklab, var(--site-accent) 55%, var(--site-bg))" />)}
      <RoseLeaf x={120} y={112} a={-30} s={1.1} /><RoseLeaf x={112} y={118} a={110} s={.95} /><RoseLeaf x={98} y={100} a={200} s={.9} />
      <RoseLeaf x={150} y={84} a={-60} s={.7} /><RoseLeaf x={92} y={150} a={140} s={.7} />
      <Bloom x={110} y={108} s={1.15} turn={8} />
      <Bloom x={168} y={132} s={.7} turn={30} />
      <Bloom x={62} y={70} s={.55} turn={-20} />
    </svg>
  );
}
/** Single small bloom between two hairlines, for section headings. */
export function BloomRule({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 40" className={className} aria-hidden>
      <path d="M8 20 H58 M102 20 H152" stroke="var(--site-accent)" strokeWidth="1" opacity=".6" />
      <RoseLeaf x={78} y={21} a={160} s={.42} /><RoseLeaf x={82} y={21} a={20} s={.42} />
      <Bloom x={80} y={20} s={.42} />
    </svg>
  );
}

/* ---------------- Ginkgo: embossed leaves and branches ---------------- */
/* A ginkgo leaf with its stalk at the origin, opening upwards (−y). */
const GK_STALK = "M0 0 Q1.2 -8 0 -16";
const GK_FAN = "M0 -16 C-8 -20 -21 -25 -31.5 -35 C-31 -44 -21 -54.5 -5 -55.5 Q-1.8 -51 0 -47 Q1.8 -51 5 -55.5 C21 -54.5 31 -44 31.5 -35 C21 -25 8 -20 0 -16Z";
const GK_VEINS = (() => {
  const out: string[] = [];
  for (let a = -51; a <= 51; a += 8.5) {
    if (Math.abs(a) < 3) continue;
    const t = (a * Math.PI) / 180;
    const r = 34 - Math.abs(a) * 0.12;
    const end: Pt = [Math.sin(t) * r, -17 - Math.cos(t) * r];
    const mid: Pt = [Math.sin(t * 0.8) * r * 0.5, -17 - Math.cos(t * 0.8) * r * 0.5];
    out.push(`M0 -17Q${r1(mid[0])} ${r1(mid[1])} ${r1(end[0])} ${r1(end[1])}`);
  }
  return out.join("");
})();
const GK_LEAF = "color-mix(in oklab, var(--site-accent) 36%, var(--site-bg))";
const GK_LINE = "color-mix(in oklab, var(--site-accent) 62%, var(--site-bg))";

function GkLeaf({ x, y, a, s = 1 }: { x: number; y: number; a: number; s?: number }) {
  return (
    <g transform={`translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${s})`}>
      <path d={GK_STALK} fill="none" stroke={GK_LINE} strokeWidth={1.4 / s} strokeLinecap="round" />
      <path d={GK_FAN} fill={GK_LEAF} />
      <path d={GK_VEINS} fill="none" stroke={GK_LINE} strokeWidth={0.55 / s} opacity=".55" />
    </g>
  );
}
function GkBud({ x, y, a, s = 1 }: { x: number; y: number; a: number; s?: number }) {
  return (
    <g transform={`translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${s})`}>
      <path d="M0 0 Q.8 -6 0 -11" fill="none" stroke={GK_LINE} strokeWidth="1.2" strokeLinecap="round" />
      <ellipse cx="0" cy="-15" rx="3.6" ry="5" fill={GK_LEAF} />
    </g>
  );
}

type GkSpec = { stem: [Pt, Pt, Pt]; leaves: [number, number, number][]; buds: [number, number][]; twig?: [Pt, Pt, Pt]; twigLeaves?: [number, number, number][] };
/** [t along the stem, side (−1/1), size] for leaves; [t, side] for buds. */
const GK_BRANCHES: GkSpec[] = [
  {
    stem: [[312, -4], [188, 40], [36, 214]],
    leaves: [[0.16, 1, 1.25], [0.27, -1, 1.1], [0.4, 1, 1.35], [0.52, -1, 1], [0.63, 1, 1.15], [0.74, -1, 0.9], [0.85, 1, 0.95], [1, 0, 1.05]],
    buds: [[0.22, 1], [0.46, -1], [0.69, 1], [0.92, -1]],
    twig: [[205, 46], [190, 96], [150, 140]],
    twigLeaves: [[0.45, 1, 0.85], [0.75, -1, 0.75], [1, 0, 0.9]],
  },
  {
    stem: [[300, 10], [210, 70], [70, 120]],
    leaves: [[0.2, -1, 1.1], [0.36, 1, 1.25], [0.55, -1, 0.95], [0.72, 1, 1.05], [1, 0, 0.9]],
    buds: [[0.3, -1], [0.64, 1], [0.88, -1]],
  },
];
const GK_DRAWN = GK_BRANCHES.map((b) => {
  const leaves: { x: number; y: number; a: number; s: number }[] = [];
  const buds: { x: number; y: number; a: number }[] = [];
  const place = (curve: [Pt, Pt, Pt], list: [number, number, number][]) => {
    for (const [t, side, s] of list) {
      const p = quad(...curve, t);
      const d = quadTan(...curve, t);
      const along = (Math.atan2(d[0], -d[1]) * 180) / Math.PI;
      leaves.push({ x: p[0], y: p[1], a: along + side * 58, s });
    }
  };
  place(b.stem, b.leaves);
  if (b.twig && b.twigLeaves) place(b.twig, b.twigLeaves);
  for (const [t, side] of b.buds) {
    const p = quad(...b.stem, t);
    const d = quadTan(...b.stem, t);
    buds.push({ x: p[0], y: p[1], a: (Math.atan2(d[0], -d[1]) * 180) / Math.PI + side * 40 });
  }
  const line = (c: [Pt, Pt, Pt]) => `M${c[0].join(" ")}Q${c[1].join(" ")} ${c[2].join(" ")}`;
  return { stems: [line(b.stem), ...(b.twig ? [line(b.twig)] : [])], leaves, buds };
});

/**
 * A ginkgo branch, blind-embossed like the card stock of a letterpress invitation.
 * `variant` picks the shape; position, mirror and rotate it from CSS.
 */
export function GinkgoBranch({ className = "", style, variant = 0 }: { className?: string; style?: CSSProperties; variant?: 0 | 1 }) {
  const b = GK_DRAWN[variant];
  return (
    <svg viewBox="0 0 300 260" overflow="visible" className={`gk-emboss ${className}`} style={style} aria-hidden>
      {b.stems.map((d, i) => <path key={i} d={d} fill="none" stroke={GK_LINE} strokeWidth={i ? 1.6 : 2.2} strokeLinecap="round" />)}
      {b.buds.map((x, i) => <GkBud key={i} {...x} />)}
      {b.leaves.map((x, i) => <GkLeaf key={i} {...x} />)}
    </svg>
  );
}

/** Two small leaves on one stalk, for section headings. */
export function GinkgoPair({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-52 -58 104 62" className={`gk-emboss ${className}`} aria-hidden>
      <GkLeaf x={-2} y={0} a={-46} s={0.78} />
      <GkLeaf x={2} y={0} a={40} s={0.9} />
    </svg>
  );
}
