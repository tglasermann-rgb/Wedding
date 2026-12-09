"use client";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="rounded-full bg-aubergine px-5 py-2.5 text-sm font-semibold text-linen transition hover:-translate-y-0.5">
      Print
    </button>
  );
}
