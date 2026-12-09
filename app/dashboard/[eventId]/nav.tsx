"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";

export const TABS = [
  ["", "Home", "home"], ["/guests", "Guests", "guests"], ["/seating", "Seating", "seating"], ["/timeline", "Timeline", "timeline"],
  ["/tasks", "Tasks", "tasks"], ["/messages", "Messages", "messages"], ["/site", "Website", "website"], ["/settings", "Settings", "settings"],
] as const;

export function EventNav({ eventId, badges = {} }: { eventId: string; badges?: Record<string, number> }) {
  const path = usePathname();
  const base = `/dashboard/${eventId}`;
  return (
    <nav className="no-print flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {TABS.map(([href, label, icon]) => {
        const active = href === "" ? path === base : path.startsWith(base + href);
        return (
          <Link key={href} href={base + href}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${active ? "bg-aubergine text-linen" : "text-stone-600 hover:bg-stone-200/60"}`}>
            <Icon name={icon} width={18} height={18} />
            <span>{label}</span>
            {!!badges[href] && <span className={`ml-auto rounded-full px-1.5 text-[11px] ${active ? "bg-marigold text-aubergine" : "bg-marigold text-aubergine"}`}>{badges[href]}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
