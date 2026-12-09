import Link from "next/link";
import { setupProgress, type SetupStep } from "@/lib/onboarding";
import { Icon } from "@/components/icons";

/** First-run checklist on the overview. Disappears once every step is done. */
export function SetupGuide({ steps, name }: { steps: SetupStep[]; name: string }) {
  const p = setupProgress(steps);
  if (p.complete) return null;
  const C = 2 * Math.PI * 26;
  const fresh = p.done === 0;
  return (
    <section className="overflow-hidden rounded-3xl border border-marigold/40 bg-gradient-to-br from-white via-white to-marigold/10">
      <div className="flex flex-wrap items-center gap-5 px-6 pb-2 pt-6">
        <div className="relative size-16 shrink-0">
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
            <circle cx="32" cy="32" r="26" fill="none" stroke="#f0eae8" strokeWidth="7" />
            <circle cx="32" cy="32" r="26" fill="none" stroke="#f29e38" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(p.done / p.total) * C} ${C}`} />
          </svg>
          <span className="absolute inset-0 grid place-items-center font-display text-sm font-bold tabular-nums">{p.done}/{p.total}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-marigold-dark">{fresh ? "Welcome to Celebrate" : "Getting ready"}</p>
          <h2 className="font-display text-2xl font-bold tracking-tight">{fresh ? `Let's set up ${name}` : `${p.total - p.done} step${p.total - p.done === 1 ? "" : "s"} to go`}</h2>
        </div>
        {p.next && (
          <Link href={p.next.href} className="flex items-center gap-1 rounded-full bg-aubergine px-5 py-2.5 text-sm font-semibold text-linen transition hover:-translate-y-0.5">
            {p.next.cta} <Icon name="chevron" width={16} height={16} />
          </Link>
        )}
      </div>
      <ol className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => {
          const isNext = p.next?.id === s.id;
          return (
            <li key={s.id}>
              <Link href={s.href} className={`flex h-full items-start gap-3 rounded-2xl p-3 transition hover:bg-white ${isNext ? "bg-white shadow-sm ring-1 ring-marigold/50" : ""}`}>
                <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${s.done ? "bg-olive text-white" : isNext ? "bg-marigold text-aubergine" : "bg-stone-100 text-stone-500"}`}>
                  {s.done ? <Icon name="check" width={14} height={14} strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${s.done ? "text-stone-400 line-through" : ""}`}>{s.title}{s.optional && <span className="ml-1 font-normal text-stone-400">(optional)</span>}</span>
                  {!s.done && <span className="mt-0.5 block text-xs text-stone-500">{s.hint}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
