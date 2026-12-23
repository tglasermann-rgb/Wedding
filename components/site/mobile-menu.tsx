"use client";
import { useRef } from "react";

/** Phone version of the top menu: a drop-down that closes once a link is tapped. */
export function MobileMenu({ links }: { links: { id: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} className="site-menu relative @3xl:hidden">
      <summary aria-label="Menu" className="grid h-9 w-9 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </summary>
      <div className="absolute right-0 top-11 flex min-w-48 flex-col rounded-xl py-2 text-sm normal-case tracking-normal shadow-xl" style={{ background: "var(--site-bg)", color: "var(--site-fg)", border: "1px solid var(--line)" }}>
        {links.map((l) => <a key={l.id} href={`#${l.id}`} onClick={() => ref.current?.removeAttribute("open")} className="px-5 py-2.5">{l.label}</a>)}
      </div>
    </details>
  );
}
