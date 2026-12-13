"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { activityEmoji, activityText, fullName, type ActivityItem } from "@/lib/activity";
import type { RsvpStatus } from "@/lib/types";
import { Confetti } from "@/components/home/confetti";
import { Icon } from "@/components/icons";

interface LiveCtx { fresh: ActivityItem[]; notify: NotificationPermission | "unsupported"; enableNotify: () => void }
const Ctx = createContext<LiveCtx>({ fresh: [], notify: "unsupported", enableNotify: () => {} });
export const useLive = () => useContext(Ctx);

const read = <T,>(f: () => T, fallback: T) => { try { return f(); } catch { return fallback; } };

/**
 * Listens to the event's replies, check-ins and photos over Supabase Realtime (RLS applies),
 * shows a toast for each, pings the browser when the tab is in the background, and refreshes
 * the server-rendered numbers.
 */
export function LiveProvider({ eventId, children }: { eventId: string; children: ReactNode }) {
  const router = useRouter();
  const [fresh, setFresh] = useState<ActivityItem[]>([]);
  const [toasts, setToasts] = useState<ActivityItem[]>([]);
  const [notify, setNotify] = useState<LiveCtx["notify"]>("unsupported");
  const seen = useRef(new Map<string, number>());
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { setNotify(read(() => ("Notification" in window ? Notification.permission : "unsupported"), "unsupported")); }, []);

  const push = useCallback((item: ActivityItem) => {
    // Two sessions answered in one go arrive as two rows: show them once.
    const last = seen.current.get(item.id);
    if (last && Date.now() - last < 8000) return;
    seen.current.set(item.id, Date.now());
    setFresh((f) => [item, ...f.filter((x) => x.id !== item.id)].slice(0, 30));
    setToasts((t) => [...t, item].slice(-3));
    setTimeout(() => setToasts((t) => t.filter((x) => x !== item)), 6500);
    if (document.hidden && read(() => Notification.permission === "granted", false)) {
      read(() => new Notification(`${activityEmoji(item)} ${activityText(item)}`, { body: "Celebrate", icon: "/icons/icon-192.png", tag: item.id }), null);
    }
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => router.refresh(), 1500);
  }, [router]);

  useEffect(() => {
    const sb = createClient();
    const nameOf = async (guestId: string) => {
      const { data } = await sb.from("guests").select("first_name,last_name").eq("id", guestId).maybeSingle();
      return fullName(data);
    };
    // Realtime applies row-level security, so the socket must carry the signed-in
    // user's token. Without it the channel joins as anonymous and every change is filtered out.
    let channel: ReturnType<typeof sb.channel> | null = null;
    let cancelled = false;
    const { data: authSub } = sb.auth.onAuthStateChange((_e, session) => {
      if (session?.access_token) sb.realtime.setAuth(session.access_token);
    });
    const start = async () => {
      const { data } = await sb.auth.getSession();
      if (cancelled) return;
      if (data.session?.access_token) await sb.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = sb.channel(`event-live-${eventId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rsvp_responses", filter: `event_id=eq.${eventId}` }, async (p) => {
        const r = p.new as { guest_id?: string; status?: RsvpStatus; channel?: string | null; responded_at?: string | null };
        if (!r?.guest_id || !r.responded_at || r.status === "pending") return;
        if (Date.now() - new Date(r.responded_at).getTime() > 120_000) return;
        push({ id: `rsvp-${r.guest_id}`, kind: "rsvp", at: r.responded_at, status: r.status, channel: r.channel, name: await nameOf(r.guest_id) });
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "guests", filter: `event_id=eq.${eventId}` }, (p) => {
        const g = p.new as { id: string; first_name: string; last_name: string | null; checked_in_at: string | null };
        if (!g.checked_in_at || Date.now() - new Date(g.checked_in_at).getTime() > 60_000) return;
        push({ id: `in-${g.id}`, kind: "checkin", at: g.checked_in_at, name: fullName(g) });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "session_checkins", filter: `event_id=eq.${eventId}` }, async (p) => {
        const c = p.new as { session_id: string; guest_id: string; checked_in_at: string };
        if (!c?.guest_id || Date.now() - new Date(c.checked_in_at).getTime() > 60_000) return;
        push({ id: `in-${c.session_id}-${c.guest_id}`, kind: "checkin", at: c.checked_in_at, name: await nameOf(c.guest_id) });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "photos", filter: `event_id=eq.${eventId}` }, (p) => {
        const ph = p.new as { id: string; uploader_name: string | null; created_at: string };
        push({ id: `ph-${ph.id}`, kind: "photo", at: ph.created_at, name: ph.uploader_name || "A guest" });
      })
      .subscribe();
    };
    start();
    return () => {
      cancelled = true;
      authSub.subscription.unsubscribe();
      if (channel) sb.removeChannel(channel);
    };
  }, [eventId, push]);

  const enableNotify = useCallback(() => {
    read(() => Notification.requestPermission().then(setNotify), null);
  }, []);

  return (
    <Ctx.Provider value={{ fresh, notify, enableNotify }}>
      {children}
      <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-44 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-28 lg:left-auto lg:right-6 lg:items-end">
        {toasts.map((t) => (
          <div key={t.id + t.at} className="slide-up pointer-events-auto relative flex w-full max-w-sm items-center gap-3 rounded-2xl bg-aubergine px-4 py-3 text-linen shadow-2xl shadow-aubergine/30">
            <span className="text-2xl">{activityEmoji(t)}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{activityText(t)}</p>
              <p className="text-xs text-linen/60">{t.kind === "rsvp" && t.channel ? `via ${t.channel === "web" ? "the website" : t.channel}` : "just now"}</p>
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y !== t))} className="text-linen/50 hover:text-linen"><Icon name="x" width={16} height={16} /></button>
            {t.kind === "rsvp" && t.status === "yes" && <Confetti count={18} />}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function NotifyToggle() {
  const { notify, enableNotify } = useLive();
  if (notify === "unsupported" || notify === "denied") return null;
  return notify === "granted" ? (
    <p className="hidden items-center gap-2 px-3 py-2 text-xs text-stone-500 lg:flex"><Icon name="bell" width={14} height={14} className="text-olive" /> Notifications on</p>
  ) : (
    <button type="button" onClick={enableNotify} className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm text-stone-600 hover:bg-stone-200/60 lg:flex">
      <Icon name="bell" width={16} height={16} /> Notify me of replies
    </button>
  );
}
