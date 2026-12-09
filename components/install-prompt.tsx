"use client";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const KEY = "celebrate-install-dismissed";

/** Registers the service worker and invites phone users to add Celebrate to their home screen. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    let dismissed = false;
    try { dismissed = !!localStorage.getItem(KEY); } catch {}
    if (standalone || dismissed || window.innerWidth >= 1024) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BeforeInstallPromptEvent); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setIos(true);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const close = () => { setEvt(null); setIos(false); try { localStorage.setItem(KEY, "1"); } catch {} };
  if (!evt && !ios) return null;

  return (
    <div className="no-print mb-5 flex items-center gap-3 rounded-2xl bg-aubergine p-3 pr-2 text-linen shadow-lg shadow-aubergine/20 animate-[page-in_.4s_ease_both]">
      <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold">Get the Celebrate app</div>
        <div className="text-xs text-linen/70">{evt ? "Install it on your phone — one tap, no store needed." : <>Tap <b>Share</b> <span aria-hidden>⬆︎</span> then <b>Add to Home Screen</b>.</>}</div>
      </div>
      {evt && <button type="button" onClick={async () => { await evt.prompt(); close(); }} className="rounded-full bg-marigold px-4 py-2 text-sm font-semibold text-aubergine">Install</button>}
      <button type="button" onClick={close} aria-label="Dismiss" className="px-2 text-lg text-linen/60">×</button>
    </div>
  );
}
