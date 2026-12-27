"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { matchesSearch, type ViewerData } from "@/lib/viewer";
import type { RsvpStatus } from "@/lib/types";

type Lang = "en" | "es";
type Filter = "all" | "yes" | "no" | "waiting";

const T = {
  en: {
    kicker: "RSVPs · view only", coming: "Coming", declined: "Not coming", waiting: "No answer yet", people: "people",
    invitations: (n: number, y: number, no: number, w: number) => `${n} invitations · ${y} coming · ${no} not coming · ${w} waiting`,
    adultsKids: (a: number, k: number) => `${a} adults${k ? ` · ${k} kids` : ""} coming`,
    declinedShort: "no", waitingShort: "waiting", recent: "Latest replies", none: "No replies yet.", search: "Search a name…", all: "All", noMatch: "Nobody matches that name.",
    maybe: "Maybe", child: "child", updated: "Updates by itself every minute.",
    reply: (s: RsvpStatus) => (s === "yes" ? "is coming" : s === "no" ? "can't make it" : s === "maybe" ? "said maybe" : "replied"),
    ago: (m: number) => (m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`),
    locale: "en-US",
  },
  es: {
    kicker: "Confirmaciones · solo lectura", coming: "Vienen", declined: "No vienen", waiting: "Sin respuesta", people: "personas",
    invitations: (n: number, y: number, no: number, w: number) => `${n} invitaciones · ${y} vienen · ${no} no vienen · ${w} sin respuesta`,
    adultsKids: (a: number, k: number) => `${a} adultos${k ? ` · ${k} niños` : ""} confirmados`,
    declinedShort: "no", waitingShort: "sin respuesta", recent: "Últimas respuestas", none: "Todavía no hay respuestas.", search: "Buscar un nombre…", all: "Todos", noMatch: "Nadie coincide con ese nombre.",
    maybe: "Quizás", child: "niño", updated: "Se actualiza solo cada minuto.",
    reply: (s: RsvpStatus) => (s === "yes" ? "viene" : s === "no" ? "no puede venir" : s === "maybe" ? "dijo quizás" : "respondió"),
    ago: (m: number) => (m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`),
    locale: "es",
  },
} as const;

const CHIP: Record<RsvpStatus, string> = {
  yes: "bg-emerald-100 text-emerald-800", no: "bg-red-100 text-red-700", maybe: "bg-amber-100 text-amber-800", pending: "bg-stone-100 text-stone-600",
};
const MARK: Record<RsvpStatus, string> = { yes: "✓", no: "✗", maybe: "?", pending: "–" };
/** Same answer for every event: one chip is enough. */
const uniform = (p: { status: RsvpStatus; bySession: { status: RsvpStatus }[] }) => p.bySession.every((s) => s.status === p.status);
const inFilter = (s: RsvpStatus, f: Filter) => f === "all" || (f === "waiting" ? s === "pending" || s === "maybe" : s === f);

export function RsvpViewer({ title, date, data, recent }: { title: string; date: string | null; data: ViewerData; recent: { name: string; status: RsvpStatus; at: string }[] }) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("en");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [now, setNow] = useState(() => Date.now());
  const t = T[lang];

  useEffect(() => {
    const saved = localStorage.getItem("viewer-lang");
    setLang(saved === "es" || saved === "en" ? saved : navigator.language.toLowerCase().startsWith("es") ? "es" : "en");
  }, []);
  useEffect(() => {
    const tick = () => { if (document.visibilityState === "visible") { router.refresh(); setNow(Date.now()); } };
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [router]);

  const pick = (l: Lang) => { setLang(l); localStorage.setItem("viewer-lang", l); };
  const sessionName = useMemo(() => new Map(data.sessions.map((s) => [s.id, s.name])), [data.sessions]);
  const label = (s: RsvpStatus) => (s === "yes" ? t.coming : s === "no" ? t.declined : s === "maybe" ? t.maybe : t.waiting);
  const shown = data.list
    .filter((inv) => matchesSearch(inv, q))
    .map((inv) => ({ ...inv, people: filter === "all" ? inv.people : inv.people.filter((p) => inFilter(p.status, filter)) }))
    .filter((inv) => inv.people.length);
  const total = data.people.yes + data.people.no + data.people.waiting;
  const pct = (n: number) => `${(n / Math.max(total, 1)) * 100}%`;
  const tabs: [Filter, string, number][] = [["all", t.all, total], ["yes", t.coming, data.people.yes], ["no", t.declined, data.people.no], ["waiting", t.waiting, data.people.waiting]];

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-10">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-widest text-stone-500 uppercase">{t.kicker}</p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          {date && <p className="text-sm text-stone-500">{new Date(date + "T12:00:00").toLocaleDateString(t.locale, { month: "long", day: "numeric", year: "numeric" })}</p>}
        </div>
        <div className="flex shrink-0 rounded-full border border-stone-200 bg-white p-0.5 text-xs font-semibold">
          {(["en", "es"] as const).map((l) => (
            <button key={l} type="button" onClick={() => pick(l)} className={`rounded-full px-3 py-1 ${lang === l ? "bg-stone-900 text-white" : "text-stone-500"}`}>{l.toUpperCase()}</button>
          ))}
        </div>
      </header>

      <section className="rounded-3xl border border-stone-200 bg-white p-5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-emerald-50 px-3 py-3"><div className="text-xs text-emerald-800 sm:text-sm">{t.coming}</div><div className="text-2xl font-semibold text-emerald-800 tabular-nums sm:text-3xl">{data.people.yes}</div></div>
          <div className="rounded-2xl bg-red-50 px-3 py-3"><div className="text-xs text-red-700 sm:text-sm">{t.declined}</div><div className="text-2xl font-semibold text-red-700 tabular-nums sm:text-3xl">{data.people.no}</div></div>
          <div className="rounded-2xl bg-amber-50 px-3 py-3"><div className="text-xs text-amber-800 sm:text-sm">{t.waiting}</div><div className="text-2xl font-semibold text-amber-800 tabular-nums sm:text-3xl">{data.people.waiting}</div></div>
        </div>
        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-stone-100">
          <div className="bg-emerald-500" style={{ width: pct(data.people.yes) }} />
          <div className="bg-red-400" style={{ width: pct(data.people.no) }} />
          <div className="bg-amber-300" style={{ width: pct(data.people.waiting) }} />
        </div>
        <p className="mt-3 text-sm text-stone-500">{total} {t.people} · {t.invitations(data.invitations.total, data.invitations.yes, data.invitations.no, data.invitations.waiting)}</p>
        {data.sessions.length > 1 && (
          <ul className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 text-sm">
            {data.sessions.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-x-3">
                <span className="font-medium">{s.name}</span>
                <span className="text-stone-600 tabular-nums">{t.adultsKids(s.adults, s.kids)} <span className="text-stone-400">· {s.people.no} {t.declinedShort} · {s.people.waiting} {t.waitingShort}</span></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-3xl border border-stone-200 bg-white p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-emerald-500" /></span>
          {t.recent}
        </h2>
        {recent.length === 0 ? <p className="text-sm text-stone-500">{t.none}</p> : (
          <ul className="space-y-1.5 text-sm">
            {recent.map((r, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${CHIP[r.status]}`}>{MARK[r.status]}</span>
                <span className="min-w-0 flex-1 truncate"><b className="font-medium">{r.name}</b> {t.reply(r.status)}</span>
                <span suppressHydrationWarning className="shrink-0 text-xs text-stone-400">{t.ago(Math.max(0, Math.round((now - Date.parse(r.at)) / 60_000)))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} autoComplete="off"
          className="w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base outline-none focus:border-stone-500 focus:ring-2 focus:ring-stone-200"
        />
        <div className="flex gap-1.5 overflow-x-auto pb-1 text-sm">
          {tabs.map(([f, l, n]) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`shrink-0 rounded-full border px-3 py-1.5 ${filter === f ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600"}`}>
              {l} <span className="tabular-nums opacity-70">{n}</span>
            </button>
          ))}
        </div>
        {shown.length === 0 ? <p className="py-8 text-center text-sm text-stone-500">{t.noMatch}</p> : (
          <ul className="space-y-2">
            {shown.map((inv) => (
              <li key={inv.key} className="rounded-2xl border border-stone-200 bg-white px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 font-medium">{inv.name}</span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${CHIP[inv.status]}`}>{label(inv.status)}</span>
                </div>
                {(inv.people.length > 1 || inv.people[0]?.name !== inv.name || !uniform(inv.people[0])) && (
                  <ul className="mt-2 space-y-1 border-t border-stone-100 pt-2 text-sm">
                    {inv.people.map((p, i) => (
                      <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
                        <span className="text-stone-700">{p.name}{p.child && <span className="text-stone-400"> · {t.child}</span>}</span>
                        {!uniform(p) ? (
                          <span className="flex flex-wrap gap-1">
                            {p.bySession.map((s) => <span key={s.id} className={`rounded-full px-2 py-0.5 text-xs ${CHIP[s.status]}`}>{sessionName.get(s.id)} {MARK[s.status]}</span>)}
                          </span>
                        ) : <span className={`rounded-full px-2 py-0.5 text-xs ${CHIP[p.status]}`}>{label(p.status)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="pb-4 text-center text-xs text-stone-400">{t.updated}</p>
    </main>
  );
}
