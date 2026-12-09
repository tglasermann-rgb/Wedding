/** Small original line art shared by the live invitation (CSS/SVG) and the envelope image (next/og). Pure. */
import type { StampId } from "./invitation";

/** Shapes pressed into the wax, in a 100×100 box. */
export const SEAL_PATHS: Record<"heart" | "floral" | "star", string> = {
  heart: "M50 84C22 64 12 50 12 35c0-11 9-20 20-20 8 0 14 4 18 11 4-7 10-11 18-11 11 0 20 9 20 20 0 15-10 29-38 49z",
  floral:
    "M50 38a12 12 0 1 1 0 24a12 12 0 1 1 0-24zM50 10c8 0 12 9 9 19-3 5-6 7-9 7s-6-2-9-7c-3-10 1-19 9-19zM50 90c-8 0-12-9-9-19 3-5 6-7 9-7s6 2 9 7c3 10-1 19-9 19zM10 50c0-8 9-12 19-9 5 3 7 6 7 9s-2 6-7 9c-10 3-19-1-19-9zM90 50c0 8-9 12-19 9-5-3-7-6-7-9s2-6 7-9c10-3 19 1 19 9zM22 22c6-6 15-2 19 7 1 6 0 9-2 11s-5 3-11 2c-9-4-13-13-6-20zM78 78c-6 6-15 2-19-7-1-6 0-9 2-11s5-3 11-2c9 4 13 13 6 20zM78 22c6 6 2 15-7 19-6 1-9 0-11-2s-3-5-2-11c4-9 13-13 20-6zM22 78c-6-6-2-15 7-19 6-1 9 0 11 2s3 5 2 11c-4 9-13 13-20 6z",
  star: "M50 8l11 29 31 2-24 20 8 30-26-17-26 17 8-30-24-20 31-2z",
};

const esc = (s: string) => s.replace(/[<>&"']/g, "");

/** A postage stamp as an SVG string (60×72). */
export function stampSvg(id: StampId, accent: string, paper = "#fbf7ef"): string {
  if (id === "none") return "";
  const a = esc(accent);
  const perf = Array.from({ length: 9 }, (_, i) => `<circle cx='${4 + i * 6.5}' cy='0' r='2.4'/><circle cx='${4 + i * 6.5}' cy='72' r='2.4'/>`).join("") +
    Array.from({ length: 11 }, (_, i) => `<circle cx='0' cy='${4 + i * 6.4}' r='2.4'/><circle cx='60' cy='${4 + i * 6.4}' r='2.4'/>`).join("");
  let art = "";
  if (id === "love") {
    art = `<path transform='translate(14 14) scale(.32)' d='${SEAL_PATHS.heart}' fill='${a}'/><text x='30' y='62' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='11' fill='${a}'>love</text>`;
  } else if (id === "floral") {
    art = `<path transform='translate(13 12) scale(.34)' d='${SEAL_PATHS.floral}' fill='${a}' fill-opacity='.85'/><path d='M30 46v12M30 52c-5-1-8-4-9-8M30 54c5-1 8-4 9-8' stroke='${a}' stroke-width='1.4' fill='none'/>`;
  } else if (id === "dove") {
    art = `<path d='M14 40c6-2 10-8 18-8 4 0 6-4 10-4l4 2-4 2c2 6-2 14-12 16-6 1-12-2-16-8zM26 34c-2-6 2-12 8-14-1 6 0 10-2 14z' fill='${a}' fill-opacity='.85'/><path d='M44 46c2 2 5 3 8 2' stroke='${a}' stroke-width='1.2' fill='none'/>`;
  } else {
    art = `<circle cx='30' cy='34' r='17' fill='none' stroke='${a}' stroke-width='1.4'/><circle cx='30' cy='34' r='13' fill='none' stroke='${a}' stroke-width='.8'/><text x='30' y='38' text-anchor='middle' font-family='Georgia,serif' font-size='10' fill='${a}'>✦ ♥ ✦</text><path d='M6 60c8-4 14 4 22 0s14 4 22 0' stroke='${a}' stroke-width='1' fill='none'/>`;
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='72' viewBox='0 0 60 72'><defs><mask id='m'><rect width='60' height='72' fill='white'/><g fill='black'>${perf}</g></mask></defs><g mask='url(#m)'><rect width='60' height='72' fill='${esc(paper)}'/><rect x='5' y='5' width='50' height='62' fill='none' stroke='${a}' stroke-opacity='.45'/>${art}</g></svg>`;
}

export const svgDataUri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
