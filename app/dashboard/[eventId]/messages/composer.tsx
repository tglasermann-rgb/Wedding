"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { renderTemplate } from "@/lib/messaging/render-template";
import { envelopeMessageText } from "@/lib/messaging/email-html";
import type { SessionRow } from "@/lib/types";
import { Icon } from "@/components/icons";
import { PRESETS, type PresetStatus } from "@/lib/messaging/presets";
import { countRecipients, sendComposed, sendComposedTest } from "./compose-actions";
import { ManualWhatsApp } from "./manual-whatsapp";
import { SMS_LIMIT, SMS_PRESETS, smsBody, smsLinks, smsSafe } from "@/lib/messaging/sms-text";

type Channel = "whatsapp" | "email" | "sms";
type Status = PresetStatus;

const VARS: [string, string][] = [
  ["first_name", "First name"], ["household", "Invitation name"], ["event_title", "Event"], ["hosts", "Hosts"],
  ["event_date", "Date"], ["invite_link", "Invitation"], ["rsvp_link", "RSVP link"], ["site_link", "Website"],
];
const AUDIENCE: [Status, string][] = [["pending", "Not replied"], ["maybe", "Maybe"], ["yes", "Attending"], ["no", "Declined"]];

export function Composer({ eventId, sessions, sample, sendingEnabled, waAuto = false, smsReady = false, envelopePreview, myEmail = "", invitations = [] }: {
  eventId: string;
  myEmail?: string;
  /** The event's invitations (households); a test email is sent as the chosen one. */
  invitations?: { id?: string; token: string; name: string }[];
  envelopePreview?: string;
  waAuto?: boolean;
  /** Twilio is configured, so texts can go out. */
  smsReady?: boolean;
  sessions: SessionRow[];
  sample: Record<string, string>;
  sendingEnabled: boolean;
}) {
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [preset, setPreset] = useState(PRESETS[1]);
  const [subject, setSubject] = useState(PRESETS[1].subject);
  const [body, setBody] = useState(PRESETS[1].body);
  const [rsvp, setRsvp] = useState<Status[]>(PRESETS[1].audience);
  const [sessionId, setSessionId] = useState("");
  const [kids, setKids] = useState(false);
  const [noEmail, setNoEmail] = useState(false);
  // "Choose people": send only to the invitations picked by name (ignores the other filters).
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [schedule, setSchedule] = useState(false);
  const [consent, setConsent] = useState(false);
  const [waMode, setWaMode] = useState<"mine" | "auto">(waAuto ? "auto" : "mine");
  // Texts: "From my iPhone" opens the Messages app per guest, from the host's own number (no Twilio, no credits).
  const [smsMode, setSmsMode] = useState<"mine" | "auto">("mine");
  const manual = (channel === "whatsapp" && waMode === "mine") || (channel === "sms" && smsMode === "mine");
  const [count, setCount] = useState<{ recipients: number; skipped: number } | null>(null);
  const [, startCount] = useTransition();
  const [state, formAction, sending] = useActionState(sendComposed.bind(null, eventId), null);
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState(myEmail);
  const [testInv, setTestInv] = useState(invitations[0]?.token ?? "");
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, startTest] = useTransition();
  const sortedInvs = useMemo(() => [...invitations].sort((a, b) => a.name.localeCompare(b.name)), [invitations]);
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const matches = useMemo(() => {
    const q = norm(search.trim());
    if (!q) return [];
    return sortedInvs.filter((h) => h.id && !picked.includes(h.id) && norm(h.name).includes(q)).slice(0, 8);
  }, [search, sortedInvs, picked]);
  const nameOf = (id: string) => invitations.find((h) => h.id === id)?.name ?? "";
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Live recipient count whenever the audience or channel changes.
  useEffect(() => {
    const fd = new FormData();
    fd.set("channel", channel);
    if (picking) {
      if (!picked.length) return setCount({ recipients: 0, skipped: 0 });
      picked.forEach((id) => fd.append("householdId", id));
    } else {
      rsvp.forEach((s) => fd.append("rsvp", s));
      if (sessionId) fd.set("sessionId", sessionId);
      if (channel !== "email" && noEmail) fd.set("noEmail", "on");
    }
    if (kids) fd.set("includeChildren", "on");
    startCount(async () => setCount(await countRecipients(eventId, fd)));
  }, [eventId, channel, rsvp, sessionId, kids, noEmail, picking, picked]);

  function pick(p: (typeof PRESETS)[number]) {
    setPreset(p); setSubject(p.subject); setBody(channel === "sms" ? SMS_PRESETS[p.id] ?? smsSafe(p.body) : p.body); setRsvp(p.audience);
  }
  function switchChannel(c: Channel) {
    // Texts start from short words that fit one SMS; switching back restores the longer ones.
    if (c === "sms" && channel !== "sms") setBody(SMS_PRESETS[preset.id] ?? smsSafe(preset.body));
    else if (c !== "sms" && channel === "sms") setBody(preset.body);
    setChannel(c);
  }
  // A text must fit one SMS for every invitation: checked with the longest invitation name and the short links.
  const smsVars = useMemo(() => {
    const longest = invitations.reduce((a, h) => (h.name.length > a.length ? h.name : a), sample.household ?? "");
    const origin = (() => { try { return new URL(sample.site_link).origin; } catch { return ""; } })();
    return { ...sample, household: longest, ...smsLinks(origin, sample.token) };
  }, [invitations, sample]);
  const smsFits = (text: string) => smsBody(renderTemplate(text, smsVars)).length <= SMS_LIMIT;
  /** Text box edits for SMS: emoji are dropped, symbols made plain, and typing stops at one SMS. */
  function editBody(next: string) {
    if (channel !== "sms") return setBody(next);
    const plain = smsSafe(next);
    if (!smsFits(plain) && plain.length > body.length) return;
    setBody(plain);
  }
  function insertVar(v: string) {
    const el = bodyRef.current;
    const token = `{{${v}}}`;
    if (!el) return setBody((b) => b + token);
    const [a, b] = [el.selectionStart, el.selectionEnd];
    const next = body.slice(0, a) + token + body.slice(b);
    if (channel === "sms" && !smsFits(next)) return;
    setBody(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + token.length, a + token.length); });
  }
  function sendTest() {
    setTestMsg(null);
    startTest(async () => {
      try {
        const r = await sendComposedTest(eventId, { to: testTo, token: testInv || undefined, presetId: preset.id, subject, body });
        setTestMsg({ ok: r.ok, text: r.message });
      } catch {
        setTestMsg({ ok: false, text: "Couldn't send the test — please reload the page and try again." });
      }
    });
  }
  const toggle = (s: Status) => setRsvp((r) => (r.includes(s) ? r.filter((x) => x !== s) : [...r, s]));

  const preview = useMemo(() => renderTemplate(body, sample), [body, sample]);
  const previewSubject = useMemo(() => renderTemplate(subject, sample), [subject, sample]);
  const linkified = preview.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? <span key={i} className="break-all text-[#027eb5] underline">{part}</span> : <span key={i}>{part}</span>);

  return (
    <section className="overflow-hidden rounded-3xl border border-stone-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-6 py-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">New message</h2>
          <p className="text-sm text-stone-500">Pick a moment, tweak the words, see exactly what your guests get.</p>
        </div>
        <div className="flex rounded-full bg-stone-100 p-1 text-sm font-semibold">
          {(["whatsapp", "sms", "email"] as const).map((c) => (
            <button key={c} type="button" onClick={() => switchChannel(c)} className={`rounded-full px-4 py-1.5 transition ${channel === c ? "bg-aubergine text-linen shadow" : "text-stone-500 hover:text-stone-800"}`}>
              {c === "whatsapp" ? "WhatsApp" : c === "sms" ? "Text" : "Email"}
            </button>
          ))}
        </div>
      </div>

      <form ref={formRef} action={formAction} className="grid lg:grid-cols-[1.1fr_1fr]">
        <input type="hidden" name="channel" value={channel} />
        <input type="hidden" name="preset" value={preset.label} />
        <input type="hidden" name="preset_id" value={preset.id} />
        <input type="hidden" name="wa_template_name" value={preset.wa} />
        {picking
          ? picked.map((id) => <input key={id} type="hidden" name="householdId" value={id} />)
          : rsvp.map((s) => <input key={s} type="hidden" name="rsvp" value={s} />)}
        {kids && <input type="hidden" name="includeChildren" value="on" />}
        {!picking && channel !== "email" && noEmail && <input type="hidden" name="noEmail" value="on" />}

        <div className="space-y-5 p-6">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">1 · What are you sending?</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button key={p.id} type="button" onClick={() => pick(p)} className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${preset.id === p.id ? "bg-marigold text-aubergine shadow-sm" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>
                  <span className="mr-1">{p.emoji}</span>{p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">2 · Your words</p>
            {channel === "email" && (
              <input name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="mb-2 w-full rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium focus:border-aubergine focus:bg-white focus:outline-none" />
            )}
            <textarea ref={bodyRef} name="body" value={body} onChange={(e) => editBody(e.target.value)} rows={channel === "sms" ? 4 : 7} className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm leading-relaxed focus:border-aubergine focus:bg-white focus:outline-none" />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-stone-400">Insert:</span>
              {VARS.map(([v, l]) => (
                <button key={v} type="button" onClick={() => insertVar(v)} className="rounded-md bg-aubergine/5 px-2 py-1 text-xs font-medium text-aubergine ring-1 ring-aubergine/10 hover:bg-aubergine/10">{l}</button>
              ))}
            </div>
            {channel === "email" && (
              <div className="mt-3 rounded-xl border border-stone-200 bg-white p-3">
                <button type="button" onClick={() => setTestOpen((o) => !o)} aria-expanded={testOpen} className="text-sm font-semibold text-aubergine underline">
                  Send me a test of this email
                </button>
                {testOpen && (
                  <div className="mt-3 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="ctest-to" className="w-40 text-sm font-medium text-stone-700">Send the test to</label>
                      <input id="ctest-to" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="name@example.com"
                        className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm" />
                    </div>
                    {sortedInvs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="ctest-inv" className="w-40 text-sm font-medium text-stone-700">As the invitation for</label>
                        <select id="ctest-inv" value={testInv} onChange={(e) => setTestInv(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm">
                          {sortedInvs.map((h) => <option key={h.token} value={h.token}>{h.name}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" onClick={sendTest} disabled={testing || !testTo.trim() || !body.trim()} className="rounded-full bg-aubergine px-4 py-1.5 text-sm font-semibold text-linen disabled:opacity-40">
                        {testing ? "Sending…" : "Send test"}
                      </button>
                      <p className="text-xs text-stone-500">Your subject and words as they are now, filled in for that invitation and marked “[Test]”. No guest gets it.</p>
                    </div>
                    {testMsg && <p role="status" className={`rounded-lg px-3 py-2 text-sm ${testMsg.ok ? "bg-olive/15 text-emerald-800" : "bg-red-50 text-red-700"}`}>{testMsg.text}</p>}
                  </div>
                )}
              </div>
            )}
            {channel === "whatsapp" && (
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {([["mine", "From my WhatsApp"], ["auto", "Automatic (Celebrate number)"]] as const).map(([m, l]) => (
                  <button key={m} type="button" onClick={() => setWaMode(m)} className={`rounded-full px-3.5 py-1.5 font-medium transition ${waMode === m ? "bg-[#128c7e] text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{l}</button>
                ))}
              </div>
            )}
            {channel === "sms" && (
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {([["mine", "From my iPhone"], ["auto", "Automatic (Celebrate number)"]] as const).map(([m, l]) => (
                  <button key={m} type="button" onClick={() => setSmsMode(m)} aria-pressed={smsMode === m} className={`rounded-full px-3.5 py-1.5 font-medium transition ${smsMode === m ? "bg-[#0a84ff] text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{l}</button>
                ))}
              </div>
            )}
            {channel === "sms" && manual && (
              <p className="mt-2 text-xs text-stone-500">Guests get it from your own number, with their personal link. We open Messages with each guest&rsquo;s text ready; you tap send. Uses no message credits.</p>
            )}
            {channel === "sms" && !manual && !smsReady && (
              <p className="mt-2 text-xs text-amber-700">Text messages aren&rsquo;t connected yet, so nothing can go out by text.</p>
            )}
            {manual && channel === "whatsapp" && (
              <p className="mt-2 text-xs text-stone-500">Guests get it from your own number, so it feels personal and replies come straight to you. We open WhatsApp with each guest&rsquo;s message ready; you tap send.</p>
            )}
            {channel === "whatsapp" && !manual && !waAuto && (
              <p className="mt-2 text-xs text-amber-700">The Celebrate WhatsApp number isn&rsquo;t connected yet. Use &ldquo;From my WhatsApp&rdquo; for now.</p>
            )}
            {channel === "whatsapp" && !manual && (
              <p className="mt-2 text-xs text-stone-500">WhatsApp sends through your approved template <code className="rounded bg-stone-100 px-1">{preset.wa}</code>; the words above fill in its blanks in order.</p>
            )}
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-500">3 · Who gets it?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => { setPicking(false); setRsvp([]); }} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${!picking && rsvp.length === 0 ? "bg-aubergine text-linen" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>Everyone</button>
              {AUDIENCE.map(([s, l]) => (
                <button key={s} type="button" onClick={() => { if (picking) { setPicking(false); setRsvp([s]); } else toggle(s); }} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${!picking && rsvp.includes(s) ? "bg-aubergine text-linen" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>{l}</button>
              ))}
              {sortedInvs.some((h) => h.id) && (
                <button type="button" onClick={() => setPicking(true)} className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${picking ? "bg-aubergine text-linen" : "bg-stone-100 text-stone-700 hover:bg-stone-200"}`}>Choose people</button>
              )}
            </div>
            {picking && (
              <div className="mt-3 space-y-2">
                {picked.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {picked.map((id) => (
                      <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-aubergine/10 py-1 pl-3 pr-1.5 text-sm font-medium text-aubergine">
                        {nameOf(id)}
                        <button type="button" onClick={() => setPicked((p) => p.filter((x) => x !== id))} aria-label={`Remove ${nameOf(id)}`} className="grid size-5 place-items-center rounded-full hover:bg-aubergine/15">×</button>
                      </span>
                    ))}
                  </div>
                )}
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type a name to find an invitation…" aria-label="Find an invitation by name"
                  className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:border-aubergine focus:outline-none" />
                {matches.length > 0 && (
                  <ul className="divide-y divide-stone-100 overflow-hidden rounded-lg border border-stone-200 bg-white">
                    {matches.map((h) => (
                      <li key={h.id}>
                        <button type="button" onClick={() => { setPicked((p) => [...p, h.id!]); setSearch(""); }} className="block w-full px-3 py-2 text-left text-sm hover:bg-stone-50">{h.name}</button>
                      </li>
                    ))}
                  </ul>
                )}
                {search.trim() && matches.length === 0 && <p className="text-xs text-stone-500">No invitation matches &ldquo;{search.trim()}&rdquo;.</p>}
                {!picked.length && !search.trim() && <p className="text-xs text-stone-500">Only the invitations you pick get it. Handy for a test or a single guest.</p>}
              </div>
            )}
            {!picking && <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              {sessions.length > 1 && (
                <select name="sessionId" value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="rounded-lg border border-stone-200 bg-white px-2 py-1.5">
                  <option value="">All events</option>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.invite_all ? s.name : `Only guests invited to ${s.name}`}</option>)}
                </select>
              )}
              <label className="flex items-center gap-2"><input type="checkbox" checked={kids} onChange={(e) => setKids(e.target.checked)} className="accent-[#2e1f3a]" /> Include children with their own contact</label>
              {channel !== "email" && (
                <label className="flex items-center gap-2"><input type="checkbox" checked={noEmail} onChange={(e) => setNoEmail(e.target.checked)} className="accent-[#2e1f3a]" /> Only invitations with no email</label>
              )}
            </div>}
            {!picking && channel !== "email" && noEmail && <p className="mt-2 text-xs text-stone-500">Invitations where someone has an email are left out, so they don&rsquo;t get it twice.</p>}
          </div>

          <div className="rounded-2xl bg-linen p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">
                {count === null ? "Counting…" : <><b className="font-display text-2xl tabular-nums">{count.recipients}</b> <span className="text-stone-600">{count.recipients === 1 ? "person" : "people"} will get it</span></>}
                {count && count.skipped > 0 && <span className="block text-xs text-stone-500">{count.skipped} skipped: no {channel === "email" ? "email" : channel === "sms" ? "US/Canada mobile" : "phone"} on file</span>}
              </p>
              {!manual && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={schedule} onChange={(e) => setSchedule(e.target.checked)} className="accent-[#2e1f3a]" /> Schedule for later</label>}
            </div>
            {schedule && !manual && <input type="datetime-local" name="scheduled_at" required className="mt-3 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm" />}
            <label className="mt-3 flex items-start gap-2 text-sm text-stone-700">
              <input type="checkbox" name="consent" checked={consent} onChange={(e) => setConsent(e.target.checked)} required className="mt-0.5 accent-[#2e1f3a]" />
              <span>I confirm these guests know me and expect to hear from me about this event.</span>
            </label>
{manual ? (
              <ManualWhatsApp key={channel} channel={channel === "sms" ? "sms" : "whatsapp"} eventId={eventId} count={count?.recipients ?? 0} consent={consent} buildForm={() => new FormData(formRef.current!)} />
            ) : (
                        <button disabled={sending || !count?.recipients || !consent || (channel === "sms" && !smsReady)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-aubergine px-6 py-3 font-semibold text-linen transition hover:bg-stone-800 active:scale-[.98] disabled:opacity-40">
              <Icon name="send" width={18} height={18} />
              {sending ? "Sending…" : schedule ? "Schedule message" : `Send to ${count?.recipients ?? 0}`}
            </button>
            )}
            {!sendingEnabled && !manual && <p className="mt-2 text-center text-xs text-stone-500">This event is a draft, so nothing actually goes out until it&rsquo;s activated.</p>}
            {state?.message && <p role="status" className={`mt-3 rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-olive/15 text-emerald-800" : "bg-red-50 text-red-700"}`}>{state.message}</p>}
          </div>
        </div>

        {/* Live preview */}
        <div className="border-t border-stone-100 bg-stone-50 p-6 lg:border-l lg:border-t-0">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-500">Preview · as {sample.household} sees it</p>
          {channel === "whatsapp" ? (
            <div className="mx-auto max-w-sm overflow-hidden rounded-[28px] bg-[#efe7de] shadow-lg ring-1 ring-stone-200">
              <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
                <span className="grid size-9 place-items-center rounded-full bg-marigold font-display text-xs font-bold text-aubergine">{(sample.hosts || "♥").split(/\s*&\s*|\s+/).map((w) => w[0]).join("").slice(0, 3)}</span>
                <div className="leading-tight"><p className="text-sm font-semibold">{sample.hosts}</p><p className="text-[11px] opacity-80">online</p></div>
              </div>
              <div className="min-h-64 p-3">
                <div key={preset.id + channel} className="slide-up max-w-[88%] whitespace-pre-wrap rounded-xl rounded-tl-sm bg-white px-3 py-2 text-sm shadow-sm">
                  {linkified}
                  <span className="ml-2 text-[10px] text-stone-400">9:41 ✓✓</span>
                </div>
                {!manual && <div className="mt-1 grid max-w-[88%] grid-cols-3 gap-1">
                  {["Yes", "No", "Maybe"].map((b) => <span key={b} className="rounded-lg bg-white py-1.5 text-center text-sm font-semibold text-[#128c7e] shadow-sm">{b}</span>)}
                </div>}
              </div>
            </div>
          ) : channel === "sms" ? (
            <div className="mx-auto max-w-sm overflow-hidden rounded-[28px] bg-white shadow-lg ring-1 ring-stone-200">
              <div className="border-b border-stone-100 bg-stone-50 px-4 py-3 text-center text-xs text-stone-500">Text message · {manual ? "from your iPhone" : "from the Celebrate number"}</div>
              <div className="min-h-64 p-3">
                <div key={preset.id + channel} className="slide-up max-w-[88%] whitespace-pre-wrap rounded-2xl rounded-bl-sm bg-stone-200 px-3 py-2 text-sm text-stone-900">
                  {(manual ? smsSafe(renderTemplate(body, { ...smsVars, household: sample.household })).trim() : smsBody(renderTemplate(body, { ...smsVars, household: sample.household }))).split(/(https?:\/\/\S+)/g).map((part, i) =>
                    /^https?:\/\//.test(part) ? <span key={i} className="break-all text-[#027eb5] underline">{part}</span> : <span key={i}>{part}</span>)}
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-md overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-stone-200">
              <div className="border-b border-stone-100 px-5 py-3 text-xs text-stone-500">
                <p><b className="text-stone-700">{sample.hosts}</b> &lt;invitations&gt;</p>
                <p className="mt-0.5 text-sm font-semibold text-stone-900">{previewSubject || "(no subject)"}</p>
              </div>
              {envelopePreview && (preset.id === "invite" || preset.id === "save") ? (
                <div key={preset.id + channel} className="slide-up px-5 py-6 text-center">
                  <p className="text-[10px] uppercase tracking-[.3em] text-stone-500">You&rsquo;re invited</p>
                  <p className="mb-4 font-serif text-lg">{sample.hosts}</p>
                  { }
                  <img src={envelopePreview} alt="Envelope" className="w-full rounded-md shadow" />
                  <span className="mt-5 inline-block rounded-full bg-aubergine px-6 py-2.5 text-sm font-semibold text-linen">Open your invitation</span>
                  <p className="mt-4 whitespace-pre-wrap text-left text-xs leading-relaxed text-stone-600">{envelopeMessageText(preview)}</p>
                  <a href="invitation" className="mt-4 block text-xs font-semibold text-aubergine underline">Design the envelope & card →</a>
                </div>
              ) : (
              <div key={preset.id + channel} className="slide-up px-6 py-6 text-center">
                <p className="font-display text-2xl font-bold tracking-tight text-aubergine">{sample.hosts}</p>
                <p className="mt-4 whitespace-pre-wrap text-left text-sm leading-relaxed text-stone-700">{linkified}</p>
                <span className="mt-5 inline-block rounded-full bg-aubergine px-6 py-2.5 text-sm font-semibold text-linen">RSVP</span>
                <p className="mt-6 text-[11px] text-stone-400">Sent with celebra<span className="text-marigold">te</span></p>
              </div>
              )}
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
