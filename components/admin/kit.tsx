import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import type { EventStatus, EventType } from "@/lib/types";

/** Shared building blocks for the super-admin console. Server-safe (no hooks). */

export function Panel({ title, href, cta, children, className = "", actions }: { title?: ReactNode; href?: string; cta?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 ${className}`}>
      {(title || href || actions) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>}
          {actions}
          {href && <Link href={href} className="flex shrink-0 items-center text-sm font-medium text-marigold-dark hover:underline">{cta ?? "Open"}<Icon name="chevron" width={16} height={16} /></Link>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Metric({ label, value, sub, tone = "plain", href }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "plain" | "dark" | "marigold" | "alert"; href?: string }) {
  const tones = {
    plain: "border border-stone-200 bg-white",
    dark: "bg-gradient-to-br from-aubergine to-[#4a2f5c] text-linen shadow-lg shadow-aubergine/20",
    marigold: "bg-marigold text-aubergine",
    alert: "border border-red-200 bg-red-50 text-red-800",
  };
  const body = (
    <>
      <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${tone === "dark" ? "text-linen/60" : tone === "plain" ? "text-stone-500" : "opacity-70"}`}>{label}</p>
      <p className="mt-2 font-display text-4xl font-bold tabular-nums tracking-tight">{value}</p>
      {sub && <p className={`mt-1 text-sm ${tone === "dark" ? "text-linen/70" : tone === "plain" ? "text-stone-500" : "opacity-80"}`}>{sub}</p>}
    </>
  );
  const cls = `block rounded-3xl p-5 transition ${tones[tone]} ${href ? "hover:-translate-y-0.5 hover:shadow-xl" : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

const STATUS_STYLE: Record<EventStatus, string> = {
  active: "bg-olive/15 text-emerald-800",
  draft: "bg-marigold/20 text-marigold-dark",
  archived: "bg-stone-200 text-stone-500",
};
export function StatusPill({ status }: { status: EventStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[status]}`}>
      <span className={`size-1.5 rounded-full ${status === "active" ? "bg-olive" : status === "draft" ? "bg-marigold" : "bg-stone-400"}`} />
      {status}
    </span>
  );
}

const TYPE_DOT: Record<EventType, string> = {
  wedding: "bg-blush", bar_mitzvah: "bg-marigold", bat_mitzvah: "bg-marigold", brit_milah: "bg-sky-200", quinceanera: "bg-olive", generic: "bg-stone-300",
};
export const typeDot = (t: EventType) => TYPE_DOT[t];

/** A thin usage bar; turns marigold past 80% and red at the limit. */
export function Usage({ label, used, max }: { label: string; used: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (used / max) * 100) : 0;
  const color = pct >= 100 ? "bg-red-500" : pct >= 80 ? "bg-marigold" : "bg-aubergine";
  return (
    <div className="min-w-0">
      <div className="flex justify-between gap-2 text-[11px] text-stone-500"><span>{label}</span><span className="tabular-nums">{used.toLocaleString()} / {max.toLocaleString()}</span></div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-stone-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

export function Countdown({ days }: { days: number }) {
  return (
    <span className={`grid size-12 shrink-0 place-items-center rounded-2xl text-center leading-none ${days <= 7 ? "bg-marigold text-aubergine" : "bg-linen text-aubergine ring-1 ring-stone-200"}`}>
      <span>
        <span className="block font-display text-lg font-bold tabular-nums">{days}</span>
        <span className="text-[9px] font-semibold uppercase tracking-wider opacity-70">{days === 1 ? "day" : "days"}</span>
      </span>
    </span>
  );
}
