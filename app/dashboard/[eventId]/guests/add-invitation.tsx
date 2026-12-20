"use client";
import { useState, useTransition } from "react";
import { invitationGuests, invitationName, TITLES, type InvitationKind } from "@/lib/guests/invitation";
import { addInvitation } from "./actions";

const KINDS: { k: InvitationKind; label: string; hint: string; icon: string }[] = [
  { k: "single", label: "One person", hint: "Mr Mateo Rivera", icon: "👤" },
  { k: "couple", label: "A couple", hint: "Mateo & Lucía Rivera", icon: "👫" },
  { k: "family", label: "A family", hint: "Mr Mateo Rivera and Family", icon: "👨‍👩‍👧" },
];
const input = "w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm focus:border-stone-500 focus:outline-none";
const label = "mb-1 block text-xs font-medium text-stone-600";

/** `events`: events only chosen guests are invited to; the ones ticked here include this invitation. */
export function AddInvitation({ eventId, events = [] }: { eventId: string; events?: { id: string; name: string }[] }) {
  const [evs, setEvs] = useState<string[]>([]);
  const [kind, setKind] = useState<InvitationKind>("single");
  const [f, setF] = useState({ title: "", first: "", last: "", first2: "", last2: "", members: "", size: 4, plusOne: false, email: "", phone: "", side: "" });
  const [name, setName] = useState<string | null>(null); // null = follow the automatic name
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));

  const members = f.members.split("\n").map((m) => m.trim()).filter(Boolean);
  const people = { kind, title: kind === "couple" ? "" : f.title, first: f.first, last: f.last, first2: f.first2, last2: f.last2, members, size: f.size, plusOne: kind === "single" && f.plusOne };
  const auto = invitationName(people);
  const shown = name ?? auto;
  const count = f.first.trim() ? invitationGuests(people).length : 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await addInvitation(eventId, { ...people, name: shown, email: f.email, phone: f.phone, side: f.side }, evs);
      setMsg({ ok: !!r?.ok, text: r?.message ?? (r?.ok ? "Added" : "Couldn't add") });
      if (r?.ok) { setF((x) => ({ ...x, title: "", first: "", last: "", first2: "", last2: "", members: "", plusOne: false, email: "", phone: "" })); setName(null); }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-semibold">Who is this invitation for?</p>
        <div className="grid grid-cols-3 gap-2">
          {KINDS.map((k) => (
            <button key={k.k} type="button" onClick={() => setKind(k.k)}
              className={`rounded-2xl border p-3 text-left transition ${kind === k.k ? "border-stone-900 bg-white shadow-sm ring-1 ring-stone-900" : "border-stone-200 bg-white/60 hover:border-stone-400"}`}>
              <span className="text-xl">{k.icon}</span>
              <span className="mt-1 block text-sm font-semibold">{k.label}</span>
              <span className="block truncate text-[11px] text-stone-500">{k.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[90px_1fr_1fr]">
        {kind !== "couple" ? (
          <label><span className={label}>Title</span>
            <select value={f.title} onChange={(e) => set({ title: e.target.value })} className={input}>
              {TITLES.map((t) => <option key={t} value={t}>{t || "—"}</option>)}
            </select>
          </label>
        ) : <span className="hidden sm:block" />}
        <label><span className={label}>{kind === "couple" ? "First person · first name" : "First name"}</span><input required value={f.first} onChange={(e) => set({ first: e.target.value })} className={input} placeholder="Mateo" /></label>
        <label><span className={label}>Last name</span><input value={f.last} onChange={(e) => set({ last: e.target.value })} className={input} placeholder="Rivera" /></label>
      </div>

      {kind === "couple" && (
        <div className="grid gap-3 sm:grid-cols-[90px_1fr_1fr]">
          <span className="hidden sm:block" />
          <label><span className={label}>Second person · first name</span><input required value={f.first2} onChange={(e) => set({ first2: e.target.value })} className={input} placeholder="Lucía" /></label>
          <label><span className={label}>Last name <span className="font-normal text-stone-400">(leave empty if the same)</span></span><input value={f.last2} onChange={(e) => set({ last2: e.target.value })} className={input} placeholder={f.last || "Morales"} /></label>
        </div>
      )}

      {kind === "single" && (
        <label className="flex items-start gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm">
          <input type="checkbox" checked={f.plusOne} onChange={(e) => set({ plusOne: e.target.checked })} className="mt-0.5" />
          <span><span className="font-medium">Can bring a plus one</span>
            <span className="block text-xs text-stone-500">They&rsquo;ll be able to add their guest&rsquo;s name when they RSVP.</span></span>
        </label>
      )}

      {kind === "family" && (
        <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
          <label><span className={label}>How many people in total?</span>
            <input type="number" min={Math.max(1, members.length + 1)} max={20} value={f.size} onChange={(e) => set({ size: Number(e.target.value) || 1 })} className={input} />
          </label>
          <label><span className={label}>Their names <span className="font-normal text-stone-400">(optional — one per line; they can also add them when they RSVP)</span></span>
            <textarea rows={2} value={f.members} onChange={(e) => set({ members: e.target.value })} className={input} placeholder={"Lucía Rivera\nSofia Rivera"} />
          </label>
        </div>
      )}

      <label className="block"><span className={label}>Name on the invitation <span className="font-normal text-stone-400">— written on the envelope; you can change it</span></span>
        <input value={shown} onChange={(e) => setName(e.target.value)} className={`${input} font-medium`} placeholder="Mr Mateo Rivera" />
      </label>
      {name !== null && name !== auto && auto && (
        <button type="button" onClick={() => setName(null)} className="-mt-2 text-xs text-stone-500 underline">Use “{auto}”</button>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <label><span className={label}>Email</span><input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} className={input} placeholder="mateo@mail.com" /></label>
        <label><span className={label}>Mobile (WhatsApp)</span><input type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} className={input} placeholder="+57 300 123 4567" /></label>
        <label><span className={label}>Whose side <span className="font-normal text-stone-400">(optional)</span></span><input value={f.side} onChange={(e) => set({ side: e.target.value })} className={input} placeholder="Bride / Groom" /></label>
      </div>
      <p className="-mt-2 text-xs text-stone-500">One email and one phone per invitation — that&rsquo;s where it gets sent.</p>

      {events.length > 0 && (
        <div>
          <p className={label}>Also invited to <span className="font-normal text-stone-400">(everyone is invited to the other events)</span></p>
          <div className="flex flex-wrap gap-3 text-sm">
            {events.map((e) => (
              <label key={e.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={evs.includes(e.id)} onChange={(x) => setEvs((v) => (x.target.checked ? [...v, e.id] : v.filter((id) => id !== e.id)))} /> {e.name}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || !f.first.trim()} className="rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
          {pending ? "Adding…" : count > 0 ? `Add invitation · ${count} ${count === 1 ? "person" : "people"}${people.plusOne ? " + plus one" : ""}` : "Add invitation"}
        </button>
        {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</span>}
      </div>
    </form>
  );
}
