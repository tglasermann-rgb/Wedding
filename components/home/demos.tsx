"use client";

import { useEffect, useState } from "react";
import { TEMPLATES, fontStack, fontsHref, onColor, type TemplateId } from "@/lib/site/templates";
import { fmtTime, liveState } from "@/lib/planner";
import { Confetti } from "./confetti";

/* ---------------------------------------------------------------- Website */

const TEMPLATE_FONTS = fontsHref(Object.values(TEMPLATES).flatMap((t) => [t.headingFont, t.bodyFont]));

export function WebsiteDemo() {
  const [templateId, setTemplateId] = useState<TemplateId>("editorial");
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [page, setPage] = useState("Story");
  const tpl = TEMPLATES[templateId];
  const v = tpl.palettes[paletteIdx]?.palette ?? tpl.palettes[0].palette;
  const onAccent = onColor(v.accent);
  return (
    <div>
      <link rel="stylesheet" href={TEMPLATE_FONTS} precedence="default" />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">Template</span>
        {Object.values(TEMPLATES).map((t) => (
          <button key={t.id} onClick={() => { setTemplateId(t.id); setPaletteIdx(0); }} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition ${templateId === t.id ? "bg-aubergine text-linen" : "bg-white ring-1 ring-stone-200 hover:ring-stone-400"}`}>
            <span className="size-3 rounded-full ring-2 ring-white" style={{ background: t.palettes[0].palette.accent }} />
            {t.name}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">Colors</span>
        {tpl.palettes.map((p, i) => (
          <button key={p.name} onClick={() => setPaletteIdx(i)} title={p.name} aria-label={p.name} className={`flex overflow-hidden rounded-full ring-2 transition hover:scale-110 ${paletteIdx === i ? "ring-marigold" : "ring-transparent"}`}>
            {[p.palette.bg, p.palette.accent, p.palette.fg].map((c) => <span key={c} className="size-5" style={{ background: c }} />)}
          </button>
        ))}
        <span className="text-xs text-stone-500">{tpl.palettes[paletteIdx]?.name}</span>
      </div>
      <div className="overflow-hidden rounded-2xl shadow-lg ring-1 ring-stone-200 transition-colors duration-500" style={{ background: v.bg, color: v.fg, fontFamily: fontStack(tpl.bodyFont) }}>
        <div className="flex items-center gap-1.5 border-b px-4 py-2.5" style={{ borderColor: v.muted }}>
          <span className="size-2.5 rounded-full bg-[#ff5f57]" /><span className="size-2.5 rounded-full bg-[#febc2e]" /><span className="size-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 truncate rounded-md px-3 py-0.5 font-sans text-[11px] opacity-70" style={{ background: v.muted }}>celebrate.host/anna-and-david</span>
        </div>
        <div className="px-6 py-8 text-center sm:px-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em]" style={{ color: v.accent }}>{tpl.tagline}</p>
          <p key={templateId} className="slide-up mt-2 text-4xl sm:text-5xl" style={{ fontFamily: fontStack(tpl.headingFont) }}>Anna &amp; David</p>
          <p className="mt-2 text-sm opacity-70">Saturday, March 13, 2027 · Hacienda Los Olivos</p>
          <nav className="mt-6 flex flex-wrap justify-center gap-1.5 text-xs font-medium">
            {["Story", "Schedule", "Travel", "Registry", "FAQ"].map((p) => (
              <button key={p} onClick={() => setPage(p)} className="rounded-full px-3 py-1.5 transition" style={page === p ? { background: v.accent, color: onAccent } : { background: v.muted }}>{p}</button>
            ))}
          </nav>
          <div key={page + templateId} className="slide-up mx-auto mt-6 max-w-sm rounded-xl p-4 text-left text-sm" style={{ background: v.muted }}>
            {page === "Story" && <p>We met at a friend&rsquo;s birthday in 2019 and haven&rsquo;t stopped talking since. We can&rsquo;t wait to celebrate with you.</p>}
            {page === "Schedule" && (
              <ul className="space-y-1.5">
                {[["4:00 PM", "Ceremony"], ["5:00 PM", "Cocktail hour"], ["6:15 PM", "Dinner & dancing"]].map(([t, l]) => <li key={l} className="flex justify-between"><span>{l}</span><span className="opacity-70">{t}</span></li>)}
              </ul>
            )}
            {page === "Travel" && <p>Hotel block at Casa Olivo until Feb 1. Shuttle leaves the hotel at 3:15 PM. 📍 Map and directions inside.</p>}
            {page === "Registry" && <p>Your presence is the gift. If you&rsquo;d like, we have a honeymoon fund and a small list at Crate &amp; Barrel.</p>}
            {page === "FAQ" && <p><b>Kids welcome?</b> Yes! There&rsquo;s a kids&rsquo; menu and a play corner.</p>}
          </div>
          <button className="mt-6 rounded-full px-6 py-2.5 text-sm font-semibold" style={{ background: v.accent, color: onAccent }}>RSVP</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- RSVP */

const MEALS = ["Chicken", "Fish", "Vegetarian", "Kids menu"];
const PARTY = [
  { name: "Rachel Levy", meal: "Fish" },
  { name: "Daniel Levy", meal: "Chicken" },
  { name: "Noa Levy (8)", meal: "Kids menu" },
];

export function RsvpDemo() {
  const [going, setGoing] = useState<Record<string, { ceremony: boolean; party: boolean; meal: string }>>(
    Object.fromEntries(PARTY.map((p) => [p.name, { ceremony: true, party: true, meal: p.meal }])),
  );
  const [sent, setSent] = useState(0);
  const coming = Object.values(going).filter((g) => g.ceremony || g.party).length;
  const set = (n: string, patch: Partial<(typeof going)[string]>) => { setGoing((g) => ({ ...g, [n]: { ...g[n], ...patch } })); setSent(0); };

  return (
    <div className="relative rounded-2xl bg-white p-5 shadow-lg ring-1 ring-stone-200 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-marigold-dark">Personal link · the Levy family</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight">Who&rsquo;s coming?</p>
      <ul className="mt-4 divide-y divide-stone-100">
        {PARTY.map(({ name }) => {
          const g = going[name];
          return (
            <li key={name} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
              <span className="font-medium">{name}</span>
              <div className="flex gap-1.5">
                {(["ceremony", "party"] as const).map((k) => (
                  <button key={k} onClick={() => set(name, { [k]: !g[k] })} className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${g[k] ? "bg-olive text-white" : "bg-stone-100 text-stone-400 line-through"}`}>
                    {k === "party" ? "Reception" : "Ceremony"}
                  </button>
                ))}
              </div>
              <select value={g.meal} onChange={(e) => set(name, { meal: e.target.value })} disabled={!g.party} className="rounded-lg border-stone-200 bg-stone-50 px-2 py-1 text-sm disabled:opacity-40">
                {MEALS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-linen px-4 py-3 text-sm">
        <span><b className="tabular-nums">{coming}</b> of 3 coming · {Object.values(going).filter((g) => g.party).map((g) => g.meal).join(", ") || "no meals"}</span>
        <button onClick={() => setSent((s) => s + 1)} className="rounded-full bg-aubergine px-4 py-2 font-semibold text-linen transition active:scale-95">{sent ? "Sent ✓" : "Send RSVP"}</button>
      </div>
      {sent > 0 && <Confetti key={sent} count={22} />}
      <p className="mt-3 text-xs text-stone-500">Add your own questions too: song requests, shuttle, allergies, anything.</p>
    </div>
  );
}

/* ---------------------------------------------------------------- WhatsApp */

type Msg = { from: "host" | "guest"; text: string; buttons?: boolean };

export function InviteDemo() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState(false);
  const [status, setStatus] = useState(0); // 0 sent, 1 delivered, 2 read
  const [round, setRound] = useState(0);

  useEffect(() => {
    setMsgs([]);
    setStatus(0);
    const t1 = setTimeout(() => setTyping(true), 300);
    const t2 = setTimeout(() => { setTyping(false); setMsgs([{ from: "host", text: "Hi Martha! 💌 You and Leo are invited to Anna & David's wedding on Saturday, March 13 at Hacienda Los Olivos. Will you join us?", buttons: true }]); }, 1500);
    const t3 = setTimeout(() => setStatus(1), 2300);
    const t4 = setTimeout(() => setStatus(2), 3300);
    return () => [t1, t2, t3, t4].forEach(clearTimeout);
  }, [round]);

  function reply(text: string) {
    setMsgs((m) => [...m.map((x) => ({ ...x, buttons: false })), { from: "guest", text }]);
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { from: "host", text: text === "Yes" ? "Wonderful! 🎉 We've saved 2 seats for you. Here's your page for meals and details: celebrate.host/r/martha" : text === "Maybe" ? "No problem! We'll send a gentle reminder in a week. 💛" : "We'll miss you! Thanks for letting us know. 💛" }]);
    }, 1100);
  }

  return (
    <div className="mx-auto max-w-sm overflow-hidden rounded-[28px] bg-[#efe7de] shadow-lg ring-1 ring-stone-200">
      <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
        <span className="grid size-9 place-items-center rounded-full bg-marigold font-display font-bold text-aubergine">A&D</span>
        <div className="leading-tight"><p className="text-sm font-semibold">Anna &amp; David 💍</p><p className="text-[11px] opacity-80">{typing ? "typing…" : "online"}</p></div>
      </div>
      <div className="flex h-80 flex-col justify-end gap-2 p-3">
        {msgs.map((m, i) => (
          <div key={i} className={`slide-up max-w-[85%] ${m.from === "guest" ? "self-end" : "self-start"}`}>
            <div className={`rounded-xl px-3 py-2 text-sm shadow-sm ${m.from === "guest" ? "rounded-tr-sm bg-[#dcf8c6]" : "rounded-tl-sm bg-white"}`}>
              {m.text}
              {m.from === "host" && i === 0 && <span className={`ml-2 text-[10px] ${status === 2 ? "text-[#34b7f1]" : "text-stone-400"}`}>{status === 0 ? "✓" : "✓✓"}</span>}
            </div>
            {m.buttons && (
              <div className="mt-1 grid grid-cols-3 gap-1">
                {["Yes", "No", "Maybe"].map((b) => <button key={b} onClick={() => reply(b)} className="rounded-lg bg-white py-1.5 text-sm font-semibold text-[#128c7e] shadow-sm transition hover:bg-stone-50 active:scale-95">{b}</button>)}
              </div>
            )}
          </div>
        ))}
        {typing && <div className="typing self-start rounded-xl bg-white px-3 py-2 text-stone-500 shadow-sm"><span>●</span><span>●</span><span>●</span></div>}
      </div>
      {msgs.length > 1 && (
        <div className="flex items-center justify-between border-t border-black/5 bg-white/60 px-4 py-2 text-xs">
          <span className="font-medium text-olive">✓ RSVP saved to your guest list</span>
          <button onClick={() => setRound((r) => r + 1)} className="font-semibold text-aubergine underline underline-offset-2">Replay</button>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Guests */

const GUESTS = [
  { name: "Martha & Leo Ruiz", status: "yes", side: "Bride", n: 2, note: "Vegetarian" },
  { name: "The Levy family", status: "yes", side: "Groom", n: 3, note: "1 child" },
  { name: "Sofía Herrera", status: "pending", side: "Bride", n: 1, note: "Opened 2× · not replied" },
  { name: "Uncle Mike", status: "maybe", side: "Groom", n: 2, note: "Asked about shuttle" },
  { name: "Grandma Rosa", status: "yes", side: "Bride", n: 1, note: "Wheelchair access" },
  { name: "Tom & Jess", status: "no", side: "Groom", n: 2, note: "Sent a gift 🎁" },
  { name: "Coworkers (5)", status: "pending", side: "Groom", n: 5, note: "Delivered, not opened" },
];
const STATUS: Record<string, { label: string; cls: string; color: string }> = {
  yes: { label: "Attending", cls: "bg-olive/15 text-emerald-800", color: "#6b7f5a" },
  maybe: { label: "Maybe", cls: "bg-marigold/20 text-marigold-dark", color: "#f29e38" },
  pending: { label: "Pending", cls: "bg-stone-100 text-stone-600", color: "#cfc4c9" },
  no: { label: "Declined", cls: "bg-blush text-stone-700", color: "#2e1f3a" },
};

export function GuestsDemo() {
  const [filter, setFilter] = useState<string>("all");
  const [reminded, setReminded] = useState(false);
  const totals: Record<string, number> = { yes: 112, maybe: 9, pending: 18, no: 21 };
  const all = Object.values(totals).reduce((a, b) => a + b, 0);
  let acc = 0;
  const C = 2 * Math.PI * 42;
  const rows = GUESTS.filter((g) => filter === "all" || g.status === filter);

  return (
    <div className="grid gap-4 md:grid-cols-[200px_1fr]">
      <div className="rounded-2xl bg-white p-5 text-center shadow-lg ring-1 ring-stone-200">
        <div className="relative mx-auto size-36">
        <svg viewBox="0 0 100 100" className="size-36 -rotate-90">
          {Object.entries(totals).map(([k, n]) => {
            const len = (n / all) * C;
            const el = <circle key={k} cx="50" cy="50" r="42" fill="none" stroke={STATUS[k].color} strokeWidth={filter === k ? 14 : 10} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} className="cursor-pointer transition-all duration-300" onClick={() => setFilter(filter === k ? "all" : k)} />;
            acc += len;
            return el;
          })}
        </svg>
        <p key={filter} className="pop-in absolute inset-0 grid place-items-center font-display text-3xl font-bold tabular-nums">{filter === "all" ? totals.yes : totals[filter]}</p>
        </div>
        <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-stone-500">{filter === "all" ? "attending" : STATUS[filter].label.toLowerCase()} of {all}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 text-left text-xs">
          <div className="rounded-lg bg-linen p-2"><b className="block text-base tabular-nums">14</b>children</div>
          <div className="rounded-lg bg-linen p-2"><b className="block text-base tabular-nums">23</b>dietary notes</div>
        </div>
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-lg ring-1 ring-stone-200">
        <div className="flex flex-wrap gap-1.5">
          {["all", "yes", "maybe", "pending", "no"].map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${filter === f ? "bg-aubergine text-linen" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>
              {f === "all" ? `All · ${all}` : `${STATUS[f].label} · ${totals[f]}`}
            </button>
          ))}
        </div>
        <ul className="mt-3 min-h-56 divide-y divide-stone-100">
          {rows.map((g) => (
            <li key={g.name} className="slide-up flex items-center justify-between gap-3 py-2.5 text-sm">
              <div className="min-w-0"><p className="truncate font-medium">{g.name} <span className="text-stone-400">· {g.n}</span></p><p className="truncate text-xs text-stone-500">{g.side} · {g.note}</p></div>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[g.status].cls}`}>{STATUS[g.status].label}</span>
            </li>
          ))}
        </ul>
        <button onClick={() => setReminded(true)} disabled={reminded} className="mt-2 w-full rounded-xl bg-marigold py-2.5 text-sm font-semibold text-aubergine transition hover:bg-[#f5ad55] disabled:bg-olive disabled:text-white">
          {reminded ? "✓ Friendly reminder scheduled for 18 households" : "Remind the 18 who haven't replied"}
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Seating */

const PEOPLE = ["Martha", "Leo", "Rachel", "Daniel", "Noa", "Rosa", "Mike", "Sofía", "Tom", "Jess"];
const TABLES = [{ id: "1", x: 80, y: 90, cap: 6, label: "Family" }, { id: "2", x: 230, y: 90, cap: 6, label: "Friends" }, { id: "3", x: 155, y: 215, cap: 4, label: "Kids" }];

export function SeatingDemo() {
  const [seats, setSeats] = useState<Record<string, string>>({ Rosa: "1" });
  const [picked, setPicked] = useState<string | null>("Martha");
  const unseated = PEOPLE.filter((p) => !seats[p]);
  const at = (t: string) => PEOPLE.filter((p) => seats[p] === t);

  function seat(t: string, who = picked) {
    if (!who) return;
    const table = TABLES.find((x) => x.id === t)!;
    if (at(t).length >= table.cap) return;
    setSeats((s) => ({ ...s, [who]: t }));
    const next = PEOPLE.find((p) => !seats[p] && p !== who) ?? null;
    setPicked(next);
  }

  function autoSeat() {
    // Families first: Ruiz and Levy to Table 1, friends to Table 2, the youngest to the kids' table.
    const plan: Record<string, string> = { Martha: "1", Leo: "1", Rachel: "1", Daniel: "1", Rosa: "1", Noa: "3", Mike: "2", "Sofía": "2", Tom: "2", Jess: "2" };
    setSeats(plan);
    setPicked(null);
  }

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_190px]">
      <div className="rounded-2xl bg-white p-3 shadow-lg ring-1 ring-stone-200">
        <svg viewBox="0 0 310 290" className="w-full">
          <rect x="105" y="8" width="100" height="22" rx="6" fill="#f4d6cf" />
          <text x="155" y="23" textAnchor="middle" fontSize="10" fontWeight="600" fill="#2e1f3a">DANCE FLOOR</text>
          {TABLES.map((t) => {
            const who = at(t.id);
            const r = t.cap === 4 ? 30 : 38;
            return (
              <g key={t.id} onClick={() => seat(t.id)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => seat(t.id, e.dataTransfer.getData("text"))} className="cursor-pointer">
                <circle cx={t.x} cy={t.y} r={r} fill={picked ? "#faf5ef" : "#f8f4f2"} stroke={picked && who.length < t.cap ? "#f29e38" : "#cfc4c9"} strokeWidth="2" strokeDasharray={picked && who.length < t.cap ? "5 4" : undefined} />
                <text x={t.x} y={t.y - 2} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2e1f3a">Table {t.id}</text>
                <text x={t.x} y={t.y + 12} textAnchor="middle" fontSize="9" fill="#7b6c7e">{t.label} · {who.length}/{t.cap}</text>
                {Array.from({ length: t.cap }, (_, i) => {
                  const a = (i / t.cap) * Math.PI * 2 - Math.PI / 2;
                  const sx = t.x + Math.cos(a) * (r + 14), sy = t.y + Math.sin(a) * (r + 14);
                  const p = who[i];
                  return (
                    <g key={i}>
                      <circle cx={sx} cy={sy} r="10" fill={p ? (p === "Rosa" ? "#f29e38" : "#2e1f3a") : "#fff"} stroke="#cfc4c9" strokeWidth={p ? 0 : 1.5} className={p ? "pop-in" : undefined} style={{ transformBox: "fill-box", transformOrigin: "center" }} />
                      {p && <text x={sx} y={sy + 3.5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{p[0]}</text>}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="rounded-2xl bg-white p-4 shadow-lg ring-1 ring-stone-200">
        <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Unseated · {unseated.length}</p>
        <p className="mt-1 text-xs text-stone-500">Pick a guest, then tap a table (or drag).</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {unseated.map((p) => (
            <button key={p} draggable onDragStart={(e) => e.dataTransfer.setData("text", p)} onClick={() => setPicked(p)} className={`rounded-full px-3 py-1 text-sm font-medium transition ${picked === p ? "bg-marigold text-aubergine ring-2 ring-marigold-dark" : "bg-stone-100 hover:bg-stone-200"}`}>{p}</button>
          ))}
          {!unseated.length && <p className="pop-in text-sm font-semibold text-olive">Everyone has a seat! 🎉</p>}
        </div>
        <div className="mt-4 flex items-center gap-3">
          {unseated.length > 0 && <button onClick={autoSeat} className="rounded-full bg-aubergine px-3 py-1.5 text-xs font-semibold text-linen transition active:scale-95">✨ Auto-seat everyone</button>}
          <button onClick={() => { setSeats({ Rosa: "1" }); setPicked("Martha"); }} className="text-xs font-semibold text-aubergine underline underline-offset-2">Reset</button>
        </div>
        <div className="mt-4 border-t border-stone-100 pt-3 text-xs text-stone-500">Round, square or banquet tables · print the chart · share a read-only plan with your venue.</div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Checklist */

const TASKS = [
  { t: "Book the venue", when: "11 months before", done: true },
  { t: "Publish your website", when: "9 months before", done: true },
  { t: "Send save-the-dates", when: "8 months before", done: true },
  { t: "Order invitations", when: "4 months before", done: false },
  { t: "Send invitations by WhatsApp", when: "3 months before", done: false },
  { t: "Finalize the menu", when: "2 months before", done: false },
  { t: "Seating chart to the venue", when: "2 weeks before", done: false },
];

export function ChecklistDemo() {
  const [done, setDone] = useState(TASKS.map((t) => t.done));
  const [burst, setBurst] = useState(0);
  const pct = Math.round((done.filter(Boolean).length / done.length) * 100);
  function toggle(i: number) {
    const next = done.map((d, j) => (j === i ? !d : d));
    setDone(next);
    if (next.every(Boolean)) setBurst((b) => b + 1);
  }
  const C = 2 * Math.PI * 26;
  return (
    <div className="relative rounded-2xl bg-white p-5 shadow-lg ring-1 ring-stone-200 sm:p-6">
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 64 64" className="size-16 -rotate-90"><circle cx="32" cy="32" r="26" fill="none" stroke="#f0eae8" strokeWidth="8" /><circle cx="32" cy="32" r="26" fill="none" stroke="#f29e38" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(pct / 100) * C} ${C}`} className="transition-all duration-500" /></svg>
        <div><p className="font-display text-3xl font-bold tabular-nums">{pct}%</p><p className="text-sm text-stone-500">ready · 94 days to go</p></div>
      </div>
      <ul className="mt-4 space-y-1">
        {TASKS.map((t, i) => (
          <li key={t.t}>
            <button onClick={() => toggle(i)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-stone-50">
              <span className={`grid size-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold transition ${done[i] ? "border-olive bg-olive text-white" : "border-stone-300"}`}>{done[i] && "✓"}</span>
              <span className={`flex-1 text-sm font-medium transition ${done[i] ? "text-stone-400 line-through" : ""}`}>{t.t}</span>
              <span className="hidden text-xs text-stone-400 sm:inline">{t.when}</span>
            </button>
          </li>
        ))}
      </ul>
      {burst > 0 && <Confetti key={burst} />}
    </div>
  );
}

/* ---------------------------------------------------------------- Day-of timeline */

const DAY = [
  { start: "14:30", title: "First look", who: "Photographer" },
  { start: "16:00", end: "16:30", title: "Ceremony", who: "Everyone" },
  { start: "16:30", title: "Family photos", who: "Both families" },
  { start: "17:00", title: "Cocktail hour", who: "Band · bar" },
  { start: "18:15", title: "Dinner", who: "Caterer" },
  { start: "19:15", title: "Toasts", who: "Maid of honor, best man" },
  { start: "19:30", title: "First dance", who: "DJ" },
  { start: "20:30", title: "Cake cutting", who: "Caterer" },
  { start: "22:30", end: "23:00", title: "Send-off", who: "Everyone" },
].map((d, i) => ({ id: String(i), day: null, start_time: d.start, end_time: d.end ?? null, ...d }));

export function TimelineDemo() {
  const [now, setNow] = useState(16 * 60 + 12);
  const { current, next } = liveState(DAY, "2027-03-13", { day: "2027-03-13", minutes: now });
  const hh = `${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`;
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
      <div className="rounded-2xl bg-aubergine p-5 text-linen shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-wider text-marigold">Live · {fmtTime(hh)}</p>
        {current ? (
          <div key={current.item.id} className="slide-up">
            <p className="mt-2 text-sm text-stone-300">Happening now</p>
            <p className="font-display text-3xl font-bold">{current.item.title}</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-marigold transition-all" style={{ width: `${current.progress * 100}%` }} /></div>
          </div>
        ) : <p className="mt-2 font-display text-2xl font-bold">Between moments ✨</p>}
        {next && <p className="mt-4 rounded-xl bg-white/10 px-3 py-2 text-sm">Next: <b>{next.item.title}</b> in {next.inMinutes} min</p>}
        <label className="mt-6 block text-xs text-stone-300">
          Drag to move through the day
          <input type="range" min={14 * 60} max={23 * 60} step={5} value={now} onChange={(e) => setNow(Number(e.target.value))} className="mt-2 w-full accent-[#f29e38]" />
        </label>
        <p className="mt-3 text-xs text-stone-300">Share it with your planner, band and photographer. Everyone sees the same live run of show.</p>
      </div>
      <ol className="relative rounded-2xl bg-white p-4 shadow-lg ring-1 ring-stone-200">
        {DAY.map((d) => {
          const isNow = current?.item.id === d.id;
          const past = !isNow && now >= Number(d.start.split(":")[0]) * 60 + Number(d.start.split(":")[1]);
          return (
            <li key={d.id} className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition ${isNow ? "bg-marigold/20" : ""}`}>
              <span className={`w-16 shrink-0 text-xs tabular-nums ${past ? "text-stone-400" : "text-stone-500"}`}>{fmtTime(d.start)}</span>
              <span className={`size-2.5 shrink-0 rounded-full ${isNow ? "bg-marigold ring-4 ring-marigold/30" : past ? "bg-stone-300" : "bg-aubergine"}`} />
              <span className={`flex-1 font-medium ${past ? "text-stone-400" : ""}`}>{d.title}</span>
              <span className="hidden text-xs text-stone-400 sm:inline">{d.who}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
