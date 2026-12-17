"use client";
import { useState, useTransition } from "react";
import { submitRsvpAction } from "@/app/[slug]/actions";
import type { RsvpStatus } from "@/lib/types";
import type { RsvpData } from "./sections";

const OPTIONS: { v: Exclude<RsvpStatus, "pending">; l: string }[] = [{ v: "yes", l: "Yes, I'll be there" }, { v: "maybe", l: "Maybe" }, { v: "no", l: "Can't make it" }];
const inp = "w-full rounded-lg border border-[var(--line)] bg-transparent px-3 py-2 text-sm text-inherit placeholder:opacity-50 [&>option]:text-black";

export function RsvpForm({ slug, data, sessions, deadline, open }: { slug: string; data: RsvpData; sessions: { id: string; name: string }[]; deadline: string | null; open: boolean }) {
  // Each person answers only for the events they're invited to.
  const mine = (g: RsvpData["guests"][number]) => sessions.filter((s) => g.sessions.includes(s.id));
  const [statuses, setStatuses] = useState<Record<string, RsvpStatus>>(() =>
    Object.fromEntries(data.guests.flatMap((g) => mine(g).map((s) => [`${g.id}:${s.id}`, g.statuses[s.id] ?? "pending"]))));
  const [meals] = useState<Record<string, string>>(() => Object.fromEntries(data.guests.map((g) => [g.id, g.meal])));
  const [answers, setAnswers] = useState<Record<string, string>>(data.answers);
  // Names for the family members the hosts left unnamed.
  const [names, setNames] = useState<Record<string, { first: string; last: string }>>(() =>
    Object.fromEntries(data.guests.filter((g) => g.unnamed).map((g) => [g.id, { first: "", last: g.lastName }])));
  const [plusOnes, setPlusOnes] = useState<{ firstName: string; lastName: string }[]>([]);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();

  const anyYes = Object.values(statuses).some((s) => s === "yes");
  const saysYes = (g: RsvpData["guests"][number]) => mine(g).some((s) => statuses[`${g.id}:${s.id}`] === "yes");
  // Someone who is coming needs a name, so the hosts know who to seat and welcome.
  const missingName = data.guests.some((g) => g.unnamed && saysYes(g) && !names[g.id]?.first.trim());
  const complete = Object.values(statuses).every((s) => s !== "pending") && !missingName;

  function submit() {
    start(async () => {
      const r = await submitRsvpAction(slug, {
        token: data.token,
        responses: Object.entries(statuses).filter(([, s]) => s !== "pending").map(([k, s]) => {
          const [guestId, sessionId] = k.split(":");
          return { guestId, sessionId, status: s as "yes" | "no" | "maybe" };
        }),
        plusOnes: plusOnes.filter((p) => p.firstName.trim()).map((p) => ({ firstName: p.firstName.trim(), lastName: p.lastName.trim() || undefined })),
        answers: Object.entries(answers).map(([k, value]) => { const [questionId, guestId] = k.split(":"); return { questionId, guestId, value }; }),
        dietary: [],
        names: Object.entries(names).filter(([, n]) => n.first.trim()).map(([guestId, n]) => ({ guestId, firstName: n.first.trim(), lastName: n.last.trim() || undefined })),
        meals: Object.entries(meals).filter(([, v]) => v).map(([guestId, value]) => ({ guestId, value })),
      });
      setResult(r);
      if (r.ok) setPlusOnes([]);
    });
  }

  if (!open) return <p className="text-center opacity-70">RSVPs will open soon.</p>;

  return (
    <div className="space-y-6">
      {data.guests.map((g, i) => (
        <div key={g.id} className="card rounded-2xl !p-5">
          {g.unnamed ? (
            <div className="mb-3">
              <div className="mb-2 text-lg font-medium">{names[g.id]?.first.trim() ? `${names[g.id].first.trim()} ${names[g.id].last.trim()}`.trim() : `Person ${i + 1}`}</div>
              <div className="grid grid-cols-2 gap-2">
                <input className={inp} placeholder="First name" aria-label={`Person ${i + 1} first name`} value={names[g.id]?.first ?? ""}
                  onChange={(e) => setNames((n) => ({ ...n, [g.id]: { ...n[g.id], first: e.target.value } }))} />
                <input className={inp} placeholder="Last name" aria-label={`Person ${i + 1} last name`} value={names[g.id]?.last ?? ""}
                  onChange={(e) => setNames((n) => ({ ...n, [g.id]: { ...n[g.id], last: e.target.value } }))} />
              </div>
            </div>
          ) : (
            <div className="mb-3 text-lg font-medium">{g.name}</div>
          )}
          {mine(g).map((s) => (
            <div key={s.id} className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm opacity-80">{s.name}</span>
              <div className="flex gap-1">
                {OPTIONS.map((o) => {
                  const active = statuses[`${g.id}:${s.id}`] === o.v;
                  return (
                    <button key={o.v} type="button" onClick={() => setStatuses((st) => ({ ...st, [`${g.id}:${s.id}`]: o.v }))}
                      className="rounded-full border px-3 py-1 text-sm transition"
                      style={active ? { background: "var(--site-accent)", color: "var(--site-on-accent)", borderColor: "var(--site-accent)" } : { borderColor: "var(--site-accent)", color: "var(--site-accent)" }}>
                      {o.l}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {saysYes(g) && (
            <div className="mt-3 space-y-2">
              {data.questions.map((q) => {
                const k = `${q.id}:${g.id}`;
                return q.kind === "select" ? (
                  <select key={q.id} className={inp} value={answers[k] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [k]: e.target.value }))}>
                    <option value="">{q.label}</option>{q.options.map((o) => <option key={o}>{o}</option>)}
                  </select>
                ) : (
                  <input key={q.id} className={inp} placeholder={q.label} value={answers[k] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [k]: e.target.value }))} />
                );
              })}
            </div>
          )}
        </div>
      ))}

      {anyYes && data.plusOnesLeft > 0 && (
        <div className="card rounded-2xl !p-5">
          <div className="mb-2 font-medium">Plus-ones ({data.plusOnesLeft - plusOnes.length} available)</div>
          {plusOnes.map((p, i) => (
            <div key={i} className="mb-2 grid grid-cols-2 gap-2">
              <input className={inp} placeholder="First name" value={p.firstName} onChange={(e) => setPlusOnes((ps) => ps.map((x, j) => (j === i ? { ...x, firstName: e.target.value } : x)))} />
              <input className={inp} placeholder="Last name" value={p.lastName} onChange={(e) => setPlusOnes((ps) => ps.map((x, j) => (j === i ? { ...x, lastName: e.target.value } : x)))} />
            </div>
          ))}
          {plusOnes.length < data.plusOnesLeft && <button type="button" className="text-sm underline" onClick={() => setPlusOnes((p) => [...p, { firstName: "", lastName: "" }])}>+ Add a plus-one</button>}
        </div>
      )}

      <div className="text-center">
        <button type="button" disabled={pending || !complete} onClick={submit}
          className="btn disabled:opacity-50">
          {pending ? "Sending…" : "Send RSVP"}
        </button>
        {!complete && <p className="mt-2 text-xs opacity-60">{missingName ? "Please write the name of each person who is coming." : "Please answer for each person and each event."}</p>}
        {deadline && <p className="mt-2 text-xs opacity-60">You can change your RSVP until {new Date(deadline + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" })}.</p>}
        {result && <p className={`mt-4 ${result.ok ? "" : "text-red-700"}`}>{result.message}</p>}
      </div>
    </div>
  );
}
