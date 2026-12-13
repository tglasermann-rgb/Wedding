"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { Icon } from "@/components/icons";

const TABS = [
  ["/admin", "Overview", "home"],
  ["/admin/events", "Events", "sparkle"],
  ["/admin/leads", "Leads", "send"],
  ["/admin/users", "Users", "guests"],
  ["/admin/activity", "Activity", "bell"],
] as const;

/** Sticky console header: brand, section tabs and the primary "New event" action. */
export function AdminNav({ email }: { email?: string | null }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href) && !path.startsWith("/admin/events/new"));
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-linen/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/admin" aria-label="Super-admin home" className="flex items-center gap-2.5">
          <Logo size={26} />
          <span className="rounded-full bg-aubergine px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-marigold">Admin</span>
        </Link>
        <nav className="order-3 -mx-4 flex w-[calc(100%+2rem)] gap-1 overflow-x-auto px-4 text-sm sm:order-none sm:mx-0 sm:w-auto sm:px-0">
          {TABS.map(([href, label, icon]) => (
            <Link key={href} href={href}
              className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 font-medium transition ${active(href) ? "bg-aubergine text-linen shadow-md shadow-aubergine/20" : "text-stone-600 hover:bg-stone-200/60 hover:text-stone-900"}`}>
              <Icon name={icon} width={16} height={16} className={active(href) ? "text-marigold" : ""} />{label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <Link href="/dashboard" className="hidden text-stone-600 hover:text-aubergine md:inline">My events</Link>
          {email && <Link href="/account" className="hidden max-w-44 truncate text-stone-400 hover:text-aubergine lg:inline">{email}</Link>}
          <Link href="/account" className="rounded-full px-2 py-1 text-stone-600 hover:text-aubergine lg:hidden">Account</Link>
          <Link href="/admin/events/new"
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-semibold transition hover:-translate-y-0.5 ${path === "/admin/events/new" ? "bg-aubergine text-linen" : "bg-marigold text-aubergine shadow-sm"}`}>
            <span className="text-lg leading-none">+</span> New event
          </Link>
        </div>
      </div>
    </header>
  );
}
