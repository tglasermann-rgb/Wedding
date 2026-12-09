import type { CSSProperties } from "react";
import type { SiteSection } from "@/lib/site/schema";

export interface SiteEvent { slug: string; title: string; hosts: string | null; date: string | null; timezone: string; locale: string; rsvpDeadline: string | null; active: boolean }
export type HeroSection = Extract<SiteSection, { type: "hero" }>;
export interface HeroProps { s: HeroSection; names: string; event: SiteEvent; rsvpCta: boolean; household?: string; overlay: boolean; logo: string }

export const fmtDate = (d: string, locale: string, o: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" }) =>
  new Date(d + "T12:00:00").toLocaleDateString(locale, o);

/** "Ana & Leo" → ["Ana", "Leo"]; anything else stays one line. */
export function splitNames(s: string): string[] {
  const parts = s.split(/\s+(?:&|and|y|\+)\s+/i).map((x) => x.trim()).filter(Boolean);
  return parts.length === 2 ? parts : [s];
}
export const monogram = (s: string) => {
  const n = splitNames(s);
  return n.length === 2 ? `${n[0][0]} & ${n[1][0]}` : s.split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
};

/** The couple's logo on the cover. `d` is its place in the entrance animation. */
export function HeroLogo({ src, d, className = "" }: { src: string; d: number; className?: string }) {
  return src ? <img src={src} alt="" className={`in logo mx-auto block w-auto object-contain ${className}`} style={{ "--d": d } as CSSProperties} /> : null;
}
