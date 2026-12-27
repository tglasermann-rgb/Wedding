"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { waAppLink, waLink, waWebLink } from "@/lib/messaging/wa-link";
import { listPart, smsAppLink } from "@/lib/messaging/sms-text";
import { markManualSent, prepareManual, type ManualRow } from "./compose-actions";

type Device = "desktop" | "ios" | "android";
type DesktopOpen = "web" | "app";
const OPEN_KEY = "celebrate.whatsappOpen";
const WINDOW_NAME = "celebrate-whatsapp";
const PART_KEY = "celebrate.manualPart";
/** How often the list picks up the guests others sharing it have opened. */
const REFRESH_MS = 30_000;

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return "android";
  // iPadOS reports itself as a Mac, but has touch.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

/**
 * Where a guest's chat opens, with as few taps as possible:
 * - computer, WhatsApp Web: straight into web.whatsapp.com in one side window that is reused for every guest,
 *   so the Celebrate page (and its "Next" button) stays visible beside it;
 * - computer, WhatsApp app: whatsapp:// opens the installed app directly;
 * - iPhone: wa.me, which iOS hands straight to the app; Android: whatsapp:// opens the app directly.
 */
function chatUrl(channel: "whatsapp" | "sms", device: Device, open: DesktopOpen, digits: string, text: string) {
  // Texts: the Messages app (iPhone, or a Mac signed in with the same Apple ID), from the host's own number.
  if (channel === "sms") return smsAppLink(`+${digits}`, text, device === "android");
  if (device === "ios") return waLink(digits, text);
  if (device === "android" || open === "app") return waAppLink(digits, text);
  return waWebLink(digits, text);
}

/**
 * "From my WhatsApp" / "From my iPhone": one chat per guest with their personal message pre-filled; the host
 * taps send. Several people can share the list (each takes a part), and each sees who the others already opened.
 */
export function ManualWhatsApp({ eventId, buildForm, count, consent, channel = "whatsapp" }: {
  eventId: string;
  channel?: "whatsapp" | "sms";
  buildForm: () => FormData;
  count: number;
  consent: boolean;
}) {
  const [rows, setRows] = useState<ManualRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, start] = useTransition();
  const [device, setDevice] = useState<Device>("desktop");
  const [openIn, setOpenIn] = useState<DesktopOpen>("web");
  const nextRef = useRef<HTMLAnchorElement>(null);
  const sms = channel === "sms";
  // Sharing the list: "1 of 3" means this person sends only the first of three parts.
  const [part, setPart] = useState<{ n: number; of: number }>({ n: 1, of: 1 });
  // The form as it was when the list was prepared, to refresh who has been opened.
  const formRef = useRef<FormData | null>(null);

  useEffect(() => {
    setDevice(detectDevice());
    const saved = localStorage.getItem(OPEN_KEY);
    if (saved === "web" || saved === "app") setOpenIn(saved);
    const p = localStorage.getItem(PART_KEY)?.split("/").map(Number);
    if (p && p[1] >= 1 && p[1] <= 6 && p[0] >= 1 && p[0] <= p[1]) setPart({ n: p[0], of: p[1] });
  }, []);
  function choosePart(n: number, of: number) {
    const v = { n: Math.min(n, of), of };
    setPart(v);
    localStorage.setItem(PART_KEY, `${v.n}/${v.of}`);
  }

  // Pick up the guests that others sharing the list have opened meanwhile.
  const ready = rows !== null;
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(async () => {
      if (!formRef.current || document.hidden) return;
      const r = await prepareManual(eventId, formRef.current).catch(() => null);
      if (!r?.ok || !r.rows) return;
      const fresh = new Map(r.rows.map((x) => [x.guestId, x.sentAt]));
      setRows((rs) => rs?.map((x) => (x.sentAt ? x : { ...x, sentAt: fresh.get(x.guestId) ?? null })) ?? null);
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [ready, eventId]);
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
      const fd = buildForm();
      formRef.current = fd;
      const r = await prepareManual(eventId, fd);
      if (!r.ok) setError(r.message ?? "Something went wrong.");
      else setRows(r.rows ?? []);
    });
  }

  function open(row: ManualRow, e: React.MouseEvent<HTMLAnchorElement>) {
    if (!sms && device === "desktop" && openIn === "web") {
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
    void markManualSent(eventId, row.guestId, row.phone, row.text, channel);
  }

  // iPhone: a new tab, so this page and its progress stay put even if iOS shows the wa.me page instead of the app.
  const linkTarget = sms ? undefined : device === "desktop" && openIn === "web" ? WINDOW_NAME : device === "ios" ? "_blank" : undefined;
  const url = (r: ManualRow) => chatUrl(channel, device, openIn, r.digits!, r.text);
  const app = sms ? "Messages" : "WhatsApp";
  // iMessage blue for texts, WhatsApp green otherwise.
  const tone = sms
    ? { main: "bg-[#0a84ff] hover:bg-[#0070e0]", bar: "bg-[#0a84ff]", tick: "text-[#0a84ff]", row: "bg-[#0a84ff] hover:bg-[#0070e0]" }
    : { main: "bg-[#128c7e] hover:bg-[#0e7266]", bar: "bg-[#25d366]", tick: "text-[#128c7e]", row: "bg-[#25d366] hover:bg-[#1ebe5a]" };
  const partPicker = (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-stone-500">Sharing the list?</span>
      <select value={part.of} onChange={(e) => choosePart(part.n, Number(e.target.value))} aria-label="How many people are sending"
        className="rounded-lg border border-stone-200 bg-white px-2 py-1">
        <option value={1}>Just me</option>
        {[2, 3, 4, 5, 6].map((k) => <option key={k} value={k}>{k} people</option>)}
      </select>
      {part.of > 1 && (
        <>
          <span className="text-stone-500">I send part</span>
          <select value={part.n} onChange={(e) => choosePart(Number(e.target.value), part.of)} aria-label="Which part I send"
            className="rounded-lg border border-stone-200 bg-white px-2 py-1">
            {Array.from({ length: part.of }, (_, i) => <option key={i} value={i + 1}>{i + 1} of {part.of}</option>)}
          </select>
        </>
      )}
    </div>
  );
  const picker = !sms && device === "desktop" && (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-stone-500">Open in</span>
      {([["web", "WhatsApp Web"], ["app", "WhatsApp app"]] as const).map(([o, l]) => (
        <button key={o} type="button" onClick={() => chooseOpen(o)} aria-pressed={openIn === o}
          className={`rounded-full px-3 py-1 font-medium transition ${openIn === o ? "bg-[#128c7e] text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{l}</button>
      ))}
    </div>
  );
  const tip = sms
    ? device === "desktop"
      ? "Messages opens with the text ready (on a Mac signed in to your iPhone's Apple ID; for Android guests turn on Text Message Forwarding on your iPhone). Press Enter to send, then click Next here."
      : "Tap Next, tap send in Messages, then come back here for the next one."
    : device !== "desktop"
    ? "Tap Next, tap send in WhatsApp, then come back here for the next one."
    : openIn === "web"
      ? "WhatsApp Web opens in one window beside this page. Press Enter to send, then click Next here. Close other WhatsApp Web tabs first."
      : "Your WhatsApp app opens with the message ready. Press Enter to send, then click Next here. Tick “Always allow” the first time your browser asks.";

  if (!rows) {
    return (
      <div className="mt-4 space-y-2">
        {picker}
        {partPicker}
        <button type="button" onClick={prepare} disabled={loading || !count || !consent} className={`flex w-full items-center justify-center gap-2 rounded-full ${tone.main} px-6 py-3 font-semibold text-white transition active:scale-[.98] disabled:opacity-40`}>
          {loading ? "Preparing…" : `Prepare ${count} personal message${count === 1 ? "" : "s"}`}
        </button>
        <p className="text-center text-xs text-stone-500">{tip}</p>
        {error && <p role="status" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  const all = rows;
  const mine = part.of > 1 ? all.filter((r) => listPart(r.householdId, part.of) === part.n) : all;
  const done = mine.filter((r) => r.sentAt).length;
  const next = mine.find((r) => !r.sentAt && r.digits);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <p><b className="font-display text-xl tabular-nums">{done}</b> <span className="text-stone-600">of {mine.length} opened{part.of > 1 && ` · part ${part.n} of ${part.of}`}</span></p>
        <button type="button" onClick={() => setRows(null)} className="text-xs font-medium text-stone-500 underline hover:text-stone-800">Start over</button>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
        <div className={`h-full rounded-full ${tone.bar} transition-all`} style={{ width: `${mine.length ? (done / mine.length) * 100 : 0}%` }} />
      </div>
      {picker}
      {partPicker}
      {next && (
        <a ref={nextRef} href={url(next)} target={linkTarget} rel="noopener noreferrer" onClick={(e) => open(next, e)}
          className={`flex w-full items-center justify-center gap-2 rounded-full ${tone.main} px-6 py-3 font-semibold text-white transition active:scale-[.98]`}>
          Next: {next.name} →
        </a>
      )}
      {next && <p className="text-center text-xs text-stone-500">{tip}</p>}
      {next && sms && <p className="text-center text-xs text-stone-500">Go at a calm pace, a few at a time with breaks: many texts in a row from one number can be flagged as spam.</p>}
      <ul className="max-h-80 divide-y divide-stone-200 overflow-y-auto rounded-xl bg-white ring-1 ring-stone-200">
        {mine.map((r) => (
          <li key={r.guestId} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium">{r.sentAt && <span className={`mr-1 ${tone.tick}`}>✓</span>}{r.name}</p>
              <p className="truncate text-xs text-stone-500">
                {r.phone}
                {!r.digits && <span className="ml-1 text-red-600">· number looks wrong</span>}
                {r.digits && !r.international && <span className="ml-1 text-amber-700">· add country code (e.g. +1)</span>}
              </p>
            </div>
            {r.digits && (
              <a href={url(r)} target={linkTarget} rel="noopener noreferrer" onClick={(e) => open(r, e)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${r.sentAt ? "bg-stone-100 text-stone-600 hover:bg-stone-200" : `${tone.row} text-white`}`}>
                {r.sentAt ? "Open again" : `Open ${app}`}
              </a>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-stone-500">✓ means {app} was opened for that guest, here or by someone sharing the list. We can&rsquo;t see whether send was tapped.</p>
      {done === mine.length && mine.length > 0 && <p className="rounded-lg bg-olive/15 px-3 py-2 text-sm text-emerald-800">All done! Replies come straight to your {sms ? "phone" : "WhatsApp"}, and RSVPs show up here as guests answer.</p>}
    </div>
  );
}
