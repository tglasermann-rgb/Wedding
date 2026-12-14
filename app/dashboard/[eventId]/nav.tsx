"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";

export const TABS = [
  ["", "Home", "home"], ["/guests", "Guests", "guests"], ["/seating", "Seating", "seating"], ["/timeline", "Timeline", "timeline"],
  ["/tasks", "Tasks", "tasks"], ["/budget", "Budget", "budget"], ["/messages", "Messages", "messages"], ["/invitation", "Invitation", "invitation"], ["/site", "Website", "website"], ["/photos", "Photos", "photos"],
  ["/checkin", "Check-in", "checkin"], ["/settings", "Settings", "settings"],
] as const;
/** Bottom tab bar on phones: the four most used tabs, the rest live under "More". */
const PRIMARY = ["", "/guests", "/seating", "/messages"];

export function EventNav({ eventId, badges = {}, allowed }: { eventId: string; badges?: Record<string, ReactNode>; /** Tabs this member can open (hrefs); Home is always there. */ allowed: string[] }) {
  const tabs = TABS.filter(([h]) => h === "" || allowed.includes(h));
  const path = usePathname();
  const base = `/dashboard/${eventId}`;
  const isActive = (href: string) => (href === "" ? path === base : path.startsWith(base + href));
  const [sheet, setSheet] = useState(false);
  useEffect(() => setSheet(false), [path]);
  // Phone bar: the most used tabs first; with five or fewer tabs there's no "More".
  const ordered = [...tabs.filter(([h]) => PRIMARY.includes(h)), ...tabs.filter(([h]) => !PRIMARY.includes(h))];
  const bar = ordered.length <= 5 ? ordered : ordered.slice(0, 4);
  const rest = ordered.length <= 5 ? [] : ordered.slice(4);
  const moreActive = rest.some(([h]) => isActive(h));
  // The phone tab bar and "More" sheet are portaled to <body>: the sidebar header uses
  // backdrop-filter, which would otherwise pin these position:fixed layers to the header.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <>
      {/* Sidebar (desktop) */}
      <nav className="no-print hidden flex-col gap-1 lg:flex">
        {tabs.map(([href, label, icon]) => {
          const active = isActive(href);
          return (
            <Link key={href} href={base + href}
              className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-aubergine text-linen shadow-md shadow-aubergine/20" : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"}`}>
              <Icon name={icon} width={18} height={18} className={`transition ${active ? "text-marigold" : "group-hover:scale-110"}`} />
              <span>{label}</span>
              {badges[href]}
            </Link>
          );
        })}
      </nav>

      {mounted && createPortal(<>
      {/* Bottom tab bar (phones, installed app) */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-md" style={{ gridTemplateColumns: `repeat(${bar.length + (rest.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {bar.map(([href, label, icon]) => {
            const active = isActive(href);
            return (
              <Link key={href} href={base + href} className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold transition active:scale-95 ${active ? "text-aubergine" : "text-stone-400"}`}>
                <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? "bg-marigold/25" : ""}`}><Icon name={icon} width={20} height={20} /></span>
                {label}
                <span className="absolute right-3 top-1">{badges[href]}</span>
              </Link>
            );
          })}
          {rest.length > 0 && <button type="button" onClick={() => setSheet(true)} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold active:scale-95 ${moreActive ? "text-aubergine" : "text-stone-400"}`}>
            <span className={`grid h-8 w-14 place-items-center rounded-full ${moreActive ? "bg-marigold/25" : ""}`}><Icon name="more" width={22} height={22} /></span>
            More
          </button>}
        </div>
      </nav>

      {sheet && (
        <div className="no-print fixed inset-0 z-50 lg:hidden" onClick={() => setSheet(false)}>
          <div className="absolute inset-0 animate-[fade_.2s_ease] bg-aubergine/40 backdrop-blur-sm" />
          <div className="absolute inset-x-0 bottom-0 animate-[sheet_.3s_cubic-bezier(.2,.8,.2,1)] rounded-t-3xl bg-linen p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-stone-300" />
            <div className="grid grid-cols-4 gap-2">
              {rest.map(([href, label, icon]) => (
                <Link key={href} href={base + href} className={`relative flex flex-col items-center gap-1.5 rounded-2xl p-3 text-xs font-semibold ${isActive(href) ? "bg-aubergine text-linen" : "bg-white text-stone-700"}`}>
                  <Icon name={icon} width={22} height={22} />{label}
                  <span className="absolute right-2 top-2">{badges[href]}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
      </>, document.body)}
    </>
  );
}
