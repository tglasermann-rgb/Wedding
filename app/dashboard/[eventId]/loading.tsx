/** Shown instantly on every tab click while the server renders the page. */
export default function Loading() {
  const bar = "rounded-xl bg-gradient-to-r from-stone-200/70 via-stone-100 to-stone-200/70 bg-[length:200%_100%] animate-[shimmer_1.2s_linear_infinite]";
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className={`h-9 w-56 ${bar}`} />
      <div className={`h-40 w-full rounded-3xl ${bar}`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className={`h-36 rounded-2xl ${bar}`} style={{ animationDelay: `${i * 80}ms` }} />)}
      </div>
    </div>
  );
}
