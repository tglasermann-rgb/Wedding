"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { waAppLink, waLink, waWebLink } from "@/lib/messaging/wa-link";
import { markManualSent, prepareManual, type ManualRow } from "./compose-actions";

type Device = "desktop" | "ios" | "android";
type DesktopOpen = "web" | "app";
// v2: the app became the default on computers (WhatsApp Web can't be reused in one window).
const OPEN_KEY = "celebrate.whatsappOpen.v2";
const WINDOW_NAME = "celebrate-whatsapp";

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac, but has touch.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

/**
 * Where a guest's chat opens, with as few taps as possible:
 * - computer, WhatsApp app (default): whatsapp:// opens the installed app directly, with no new windows;
 * - computer, WhatsApp Web: straight into web.whatsapp.com in a side window. WhatsApp Web cuts its link to the
 *   page that opened it (Cross-Origin-Opener-Policy), so each guest gets a new window; we can't reuse or close it;
 * - iPhone: wa.me, which iOS hands straight to the app; Android: whatsapp:// opens the app directly.
 */
function chatUrl(device: Device, open: DesktopOpen, digits: string, text: string) {
  if (device === "ios") return waLink(digits, text);
  if (device === "android" || open === "app") return waAppLink(digits, text);
  return waWebLink(digits, text);
}

/** "Send from my WhatsApp": one chat per guest with their personal message pre-filled; the host taps send. */
export function ManualWhatsApp({ eventId, buildForm, count, consent }: {
  eventId: string;
  buildForm: () => FormData;
  count: number;
  consent: boolean;
}) {
  const [rows, setRows] = useState<ManualRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, start] = useTransition();
  const [device, setDevice] = useState<Device>("desktop");
  const [openIn, setOpenIn] = useState<DesktopOpen>("app");
  const nextRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setDevice(detectDevice());
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved === "web" || saved === "app") setOpenIn(saved);
  }, []);
  function chooseOpen(o: DesktopOpen) {
    setOpenIn(o);
    localStorage.setItem(OPEN_KEY, o);
  }
  // Keep "Next" on screen once the list is ready, so it can be clicked beside the WhatsApp window.
  useEffect(() => {
    if (rows) nextRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [rows === null]); // eslint-disable-line react-hooks/exhaustive-deps

  function prepare() {
    setError(null);
    start(async () => {
      const r = await prepareManual(eventId, buildForm());
      if (!r.ok) setError(r.message ?? "Something went wrong.");
      else setRows(r.rows ?? []);
    });
  }

  function open(row: ManualRow, e: React.MouseEvent<HTMLAnchorElement>) {
    if (device === "desktop" && openIn === "web") {
      // One WhatsApp Web window on the right half of the screen, reused for every guest.
      e.preventDefault();
      const url = e.currentTarget.href;
      const w = Math.min(820, Math.round(screen.availWidth / 2));
      const features = `popup,width=${w},height=${screen.availHeight},left=${screen.availWidth - w},top=0`;
      const win = window.open(url, WINDOW_NAME, features) ?? window.open(url, WINDOW_NAME);
      win?.focus();
    }
    opened(row);
  }

  function opened(row: ManualRow) {
    const now = new Date().toISOString();
    setRows((rs) => rs?.map((r) => (r.guestId === row.guestId ? { ...r, sentAt: now } : r)) ?? null);
    void markManualSent(eventId, row.guestId, row.phone, row.text);
  }

  // iPhone: a new tab, so this page and its progress stay put even if iOS shows the wa.me page instead of the app.
  const linkTarget = device === "desktop" && openIn === "web" ? WINDOW_NAME : device === "ios" ? "_blank" : undefined;
  const picker = device === "desktop" && (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-stone-500">Open in</span>
      {([["app", "WhatsApp app"], ["web", "WhatsApp Web"]] as const).map(([o, l]) => (
        <button key={o} type="button" onClick={() => chooseOpen(o)} aria-pressed={openIn === o}
          className={`rounded-full px-3 py-1 font-medium transition ${openIn === o ? "bg-[#128c7e] text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{l}</button>
      ))}
    </div>
  );
  const tip = device !== "desktop"
    ? "Tap Next, tap send in WhatsApp, then come back here for the next one."
    : openIn === "web"
      ? "WhatsApp Web opens a new window beside this page for each guest. Press Enter to send, close it (⌘W / Ctrl+W), then click Next here."
      : "Your WhatsApp app opens with the message ready. Press Enter to send, then click Next here. Tick “Always allow” the first time your browser asks. Nothing opens? Install the WhatsApp app or switch to WhatsApp Web.";

  if (!rows) {
    return (
      <div className="mt-4 space-y-2">
        {picker}
        <button type="button" onClick={prepare} disabled={loading || !count || !consent} className="flex w-full items-center justify-center gap-2 rounded-full bg-[#128c7e] px-6 py-3 font-semibold text-white transition hover:bg-[#0e7266] active:scale-[.98] disabled:opacity-40">
          {loading ? "Preparing…" : `Prepare ${count} personal message${count === 1 ? "" : "s"}`}
        </button>
        <p className="text-center text-xs text-stone-500">{tip}</p>
        {error && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  const done = rows.filter((r) => r.sentAt).length;
  const next = rows.find((r) => !r.sentAt && r.digits);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <p><b className="font-display text-xl tabular-nums">{done}</b> <span className="text-stone-600">of {rows.length} opened</span></p>
        <button type="button" onClick={() => setRows(null)} className="text-xs font-medium text-stone-500 underline hover:text-stone-800">Start over</button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div className="h-full rounded-full bg-[#25d366] transition-all" style={{ width: `${rows.length ? (done / rows.length) * 100 : 0}%` }} />
      </div>
      {picker}
      {next && (
        <a ref={nextRef} href={chatUrl(device, openIn, next.digits!, next.text)} target={linkTarget} rel="noopener noreferrer" onClick={(e) => open(next, e)}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[#128c7e] px-6 py-3 font-semibold text-white transition hover:bg-[#0e7266] active:scale-[.98]">
          Next: {next.name} →
        </a>
      )}
      {next && <p className="text-center text-xs text-stone-500">{tip}</p>}
      <ul className="max-h-80 divide-y divide-stone-200 overflow-y-auto rounded-xl bg-white ring-1 ring-stone-200">
        {rows.map((r) => (
          <li key={r.guestId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{r.sentAt && <span className="mr-1 text-[#128c7e]">✓</span>}{r.name}</p>
              <p className="truncate text-xs text-stone-500">
                {r.phone}
                {!r.digits && <span className="ml-1 text-red-600">· number looks wrong</span>}
                {r.digits && !r.international && <span className="ml-1 text-amber-700">· add country code (e.g. +1)</span>}
              </p>
            </div>
            {r.digits && (
              <a href={chatUrl(device, openIn, r.digits, r.text)} target={linkTarget} rel="noopener noreferrer" onClick={(e) => open(r, e)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${r.sentAt ? "bg-stone-100 text-stone-600 hover:bg-stone-200" : "bg-[#25d366] text-white hover:bg-[#1ebe5a]"}`}>
                {r.sentAt ? "Open again" : "Open WhatsApp"}
              </a>
            )}
          </li>
        ))}
      </ul>
      {done === rows.length && rows.length > 0 && <p className="rounded-lg bg-olive/15 px-3 py-2 text-sm text-emerald-800">All done! Replies come straight to your WhatsApp, and RSVPs show up here as guests answer.</p>}
    </div>
  );
}
