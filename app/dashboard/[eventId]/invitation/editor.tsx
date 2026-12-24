"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  ACCENT_COLORS, BACKDROPS, CARD_COLORS, DESIGN_IDS, DESIGNS, EFFECTS, ENVELOPE_FONTS, ENVELOPES, LINERS, NAME_FONTS, SEAL_MARKS, SEALS, SHAPES, STAMPS, TEXTURES,
  envelopePaper, envelopeWords, sealWax, linerBackground, resolveInvitation,
  type BackdropId, type DesignId, type EffectId, type EnvelopeId, type InvitationSettings, type LinerId, type SealId, type SealMark, type ShapeId, type StampId, type TextureId,
} from "@/lib/invitation";
import { SEAL_PATHS, stampSvg, svgDataUri } from "@/lib/invitation-art";
import type { EventType } from "@/lib/types";
import { fontsHref, type FontName } from "@/lib/site/templates";
import { Invitation, type InviteData } from "@/components/invite/invitation";
import { saveInvitation, sendTestInvitation } from "./actions";

const ALL_FONTS = [...new Set<FontName>([...DESIGN_IDS.flatMap((d) => [DESIGNS[d].heading, DESIGNS[d].body]), ...ENVELOPE_FONTS, ...NAME_FONTS])];
const EFFECT_ICONS: Record<EffectId, string> = { petals: "🌸", confetti: "🎊", gold: "✨", hearts: "💕", stars: "⭐", bubbles: "🫧", butterflies: "🦋", none: "—" };
const BACKDROP_PREVIEW: Record<BackdropId, string> = {
  glow: "radial-gradient(circle at 50% 0%, #fff, #e9dfd3)",
  photo: "linear-gradient(135deg, #8a7a6a, #3d3530)",
  night: "radial-gradient(1px 1px at 30% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #fff, transparent), radial-gradient(circle at 50% 0%, #26305a, #0b1022)",
  sunset: "linear-gradient(180deg, #fbd3a6, #f4a7a0 40%, #b98bb5 75%, #6f6aa8)",
  garden: "radial-gradient(ellipse 6px 3px at 30% 40%, #7d9a6a 60%, transparent 62%) 0 0/18px 18px, #eef0e6",
  silk: "linear-gradient(115deg, #e9e0f0, #fff 40%, #e6dcef 60%, #d7cbe3)",
};
const ENVELOPE_CHIPS = ["{guest}", "Dear {guest}", "For {guest}", "To our dearest {guest}"];
const MAX_AUDIO = 15 * 1024 * 1024;
const MAX_IMAGE = 10 * 1024 * 1024;

export function InvitationEditor({ eventId, canEdit, ev, initial, data, previewUrl, sitePublished, myEmail, siteLogoUrl, invitations = [] }: {
  eventId: string;
  canEdit: boolean;
  ev: { type: EventType; hosts: string | null; title: string; slug: string };
  initial: InvitationSettings;
  data: InviteData;
  previewUrl: string;
  sitePublished: boolean;
  myEmail: string;
  siteLogoUrl: string;
  /** The event's invitations (households), oldest first; the test email is sent as the chosen one. */
  invitations?: { token: string; name: string }[];
}) {
  const [s, setS] = useState<InvitationSettings>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [replay, setReplay] = useState(0);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testOpen, setTestOpen] = useState(false);
  const [testTo, setTestTo] = useState(myEmail);
  const [testInv, setTestInv] = useState(invitations[0]?.token ?? "");
  const sortedInvs = useMemo(() => [...invitations].sort((a, b) => a.name.localeCompare(b.name)), [invitations]);
  const [busy, setBusy] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const inv = useMemo(() => resolveInvitation(s, ev, siteLogoUrl), [s, ev, siteLogoUrl]);
  const dirty = JSON.stringify(s) !== saved;
  let panel = 0;
  const num = () => ++panel;
  const set = (patch: Partial<InvitationSettings>) => setS((x) => ({ ...x, ...patch }));

  // Show the closed envelope when the envelope changes, and the open card when the card changes.
  const look = (part: "envelope" | "card", patch: Partial<InvitationSettings>) => {
    set(patch);
    setOpen(part === "card");
    setReplay((r) => r + 1);
  };

  function save() {
    startSave(async () => {
      try {
        const r = await saveInvitation(eventId, s);
        setMsg({ ok: r.ok, text: r.ok ? "Saved. Your guests will see this design." : r.message });
        if (r.ok) setSaved(JSON.stringify(s));
      } catch {
        setMsg({ ok: false, text: "Couldn't save — please reload the page and try again." });
      }
    });
  }
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); if (canEdit) saveRef.current(); } };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", onKey); window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", onLeave); };
  }, [dirty, canEdit]);

  async function upload(file: File, kind: "music" | "card" | "seal"): Promise<string | null> {
    const limit = kind === "music" ? MAX_AUDIO : MAX_IMAGE;
    if (file.size > limit) { setMsg({ ok: false, text: `That file is too big (max ${limit / 1024 / 1024} MB).` }); return null; }
    setBusy(kind);
    const sb = createClient();
    const path = `${eventId}/${kind}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
    const { error } = await sb.storage.from("event-assets").upload(path, file, { upsert: false, contentType: file.type || undefined });
    setBusy(null);
    if (error) { setMsg({ ok: false, text: error.message }); return null; }
    return sb.storage.from("event-assets").getPublicUrl(path).data.publicUrl;
  }

  async function test() {
    setBusy("test");
    try {
      const r = await sendTestInvitation(eventId, testTo.trim(), testInv || undefined);
      if (r.ok) setTestOpen(false);
      setMsg({ ok: r.ok, text: r.message });
    } catch {
      setMsg({ ok: false, text: "Couldn't send the test — please reload the page and try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="-mx-4 -my-6 sm:-mx-6 lg:-mx-10 lg:-my-10">
      <link rel="stylesheet" href={fontsHref(ALL_FONTS)} precedence="site-fonts" />

      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-stone-200 bg-white/85 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mr-auto min-w-0">
          <h1 className="font-display text-xl font-bold tracking-tight">Invitation</h1>
          <p className="text-xs text-stone-500">A sealed envelope with each guest&rsquo;s name that opens into your card.</p>
        </div>
        <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-200">Preview as a guest ↗</a>
        {canEdit && (
          <>
            <button type="button" onClick={() => setTestOpen((o) => !o)} disabled={dirty} title={dirty ? "Save first" : undefined} aria-expanded={testOpen} className="rounded-full bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-200 disabled:opacity-40">
              Send a test email
            </button>
            <button type="button" onClick={save} disabled={!dirty || saving} className="rounded-full bg-aubergine px-5 py-2 text-sm font-semibold text-linen shadow disabled:opacity-40">
              {saving ? "Saving…" : dirty ? "Save" : "Saved"}
            </button>
          </>
        )}
      </div>
      {canEdit && testOpen && !dirty && (
        <form
          onSubmit={(e) => { e.preventDefault(); test(); }}
          className="mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm sm:mx-6"
        >
          <label htmlFor="test-to" className="text-sm font-medium text-stone-700">Send the test to</label>
          <input
            id="test-to" type="email" required autoFocus value={testTo} onChange={(e) => setTestTo(e.target.value)}
            placeholder="name@example.com" className="min-w-0 flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm sm:max-w-xs"
          />
          <button type="submit" disabled={busy === "test" || !testTo.trim()} className="rounded-full bg-aubergine px-4 py-1.5 text-sm font-semibold text-linen disabled:opacity-40">
            {busy === "test" ? "Sending…" : "Send"}
          </button>
          {myEmail && testTo.trim().toLowerCase() !== myEmail.toLowerCase() && (
            <button type="button" onClick={() => setTestTo(myEmail)} className="text-xs text-stone-500 underline">Use my email</button>
          )}
          {sortedInvs.length > 0 && (
            <div className="flex basis-full flex-wrap items-center gap-2">
              <label htmlFor="test-inv" className="text-sm font-medium text-stone-700">Send it as the invitation for</label>
              <select
                id="test-inv" value={testInv} onChange={(e) => setTestInv(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm sm:max-w-xs"
              >
                {sortedInvs.map((h) => <option key={h.token} value={h.token}>{h.name}</option>)}
              </select>
              {testInv && (
                <a href={`/${ev.slug}/invite?i=${encodeURIComponent(testInv)}`} target="_blank" rel="noopener noreferrer" className="text-xs text-stone-500 underline">Preview this one ↗</a>
              )}
            </div>
          )}
          <p className="basis-full text-xs text-stone-500">
            It arrives exactly as {sortedInvs.length ? "that invitation" : "your first guest"} would get it, marked “[Test]”, with the words of the last invitation you sent from Messages. To test new words, use “Send me a test” in Messages. Nothing is sent to the guests.
          </p>
        </form>
      )}
      {msg && <p role="status" className={`mx-4 mt-3 rounded-lg px-3 py-2 text-sm sm:mx-6 ${msg.ok ? "bg-olive/15 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg.text}</p>}
      {!sitePublished && <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 sm:mx-6">Publish your website so the RSVP button on the invitation works.</p>}

      <div className="grid gap-6 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <fieldset disabled={!canEdit} className="min-w-0 space-y-6">
          {/* 1. Card design */}
          <Panel n={num()} title="Choose your card">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
              {DESIGN_IDS.map((id) => (
                <DesignTile key={id} id={id} hosts={data.hosts} active={!inv.cardImageUrl && inv.design === id}
                  onClick={() => look("card", { design: id, cardColor: undefined, accentColor: undefined, cardImageUrl: "" })} />
              ))}
              <label className={`group relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed p-3 text-center text-sm transition ${inv.cardImageUrl ? "border-aubergine" : "border-stone-300 hover:border-stone-400"}`}>
                {inv.cardImageUrl ? (
                   
                  <img src={inv.cardImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <>
                    <span className="text-2xl">⬆</span>
                    <span className="font-semibold">{busy === "card" ? "Uploading…" : "Upload your own"}</span>
                    <span className="text-xs text-stone-500">JPG or PNG of your designed card</span>
                  </>
                )}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (f) { const url = await upload(f, "card"); if (url) look("card", { cardImageUrl: url }); }
                }} />
              </label>
            </div>
            {inv.cardImageUrl && (
              <button type="button" onClick={() => look("card", { cardImageUrl: "" })} className="mt-3 text-sm text-stone-600 underline">Remove my card and use a design</button>
            )}
          </Panel>

          {/* 2. Colors (with an uploaded card only the buttons & details color applies) */}
          <Panel n={num()} title={inv.cardImageUrl ? "Button color" : "Card colors"}>
            {!inv.cardImageUrl && (
              <>
                <p className="mb-2 text-sm font-medium">Card</p>
                <Swatches colors={CARD_COLORS} value={inv.cardColor} onPick={(c) => look("card", { cardColor: c })} />
              </>
            )}
            <p className={`mb-2 text-sm font-medium ${inv.cardImageUrl ? "" : "mt-4"}`}>Details &amp; buttons</p>
            <Swatches colors={ACCENT_COLORS} value={inv.accentColor} onPick={(c) => look("card", { accentColor: c })} />
            {inv.cardImageUrl && <p className="mt-2 text-xs text-stone-500">Used for the RSVP button and the links under your card. Tap the rainbow circle for any color.</p>}
            {(s.cardColor || s.accentColor) && (
              <button type="button" onClick={() => look("card", { cardColor: undefined, accentColor: undefined })} className="mt-3 text-sm text-stone-600 underline">Reset to the design&rsquo;s colors</button>
            )}
          </Panel>

          {/* 3. Wording */}
          {!inv.cardImageUrl && (
            <Panel n={num()} title="Wording">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField label="Small line above the names" value={inv.intro} placeholder="Together with their families" maxLength={120} onChange={(v) => look("card", { intro: v })} />
                <TextField label="Line under the names" value={inv.line} onChange={(v) => look("card", { line: v })} />
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" checked={inv.showPhoto} onChange={(e) => look("card", { showPhoto: e.target.checked })} className="accent-[#2e1f3a]" />
                Show the cover photo from my website {!data.photoUrl && <span className="text-stone-500">(add one in Website first)</span>}
              </label>
              <p className="mt-2 text-xs text-stone-500">Date, time and place come from your Timeline / event details.</p>
            </Panel>
          )}

          {/* Style & finish */}
          {!inv.cardImageUrl && (
            <Panel n={num()} title="Style & finish">
              <p className="mb-2 text-sm font-medium">Card shape</p>
              <Chips<ShapeId> options={SHAPES} value={inv.shape} onPick={(id) => look("card", { shape: id })}
                render={(id) => <ShapeIcon id={id} />} />

              <p className="mb-2 mt-5 text-sm font-medium">Paper finish</p>
              <Chips<TextureId> options={TEXTURES} value={inv.texture} onPick={(id) => look("card", { texture: id })} />

              <p className="mb-2 mt-5 text-sm font-medium">Font for your names</p>
              <div className="flex flex-wrap gap-2">
                <FontChip label="Design's own" font={DESIGNS[inv.design].heading} active={!inv.namesFont} sample={data.hosts} onClick={() => look("card", { namesFont: "" })} />
                {NAME_FONTS.map((f) => (
                  <FontChip key={f} label={f} font={f} active={inv.namesFont === f} sample={data.hosts} onClick={() => look("card", { namesFont: f })} />
                ))}
              </div>
            </Panel>
          )}

          {/* Opening: shown for every card, their own uploaded card too. */}
          <Panel n={num()} title="Opening">
              <p className="mb-2 text-sm font-medium">When the card comes out</p>
              <Chips<EffectId> options={EFFECTS} value={inv.effect} onPick={(id) => look("card", { effect: id })}
                render={(id) => <span className="text-lg leading-none">{EFFECT_ICONS[id]}</span>} />

              <p className="mb-2 mt-5 text-sm font-medium">Background behind the envelope</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(BACKDROPS) as BackdropId[]).map((id) => (
                  <button key={id} type="button" onClick={() => look("envelope", { backdrop: id })} title={BACKDROPS[id].label}
                    className={`flex flex-col items-center gap-1 rounded-xl p-1 text-xs ${inv.backdrop === id ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:ring-stone-400"}`}>
                    <span className="block h-10 w-16 rounded-lg" style={{ background: id === "photo" && data.photoUrl ? `center/cover url("${data.photoUrl}")` : BACKDROP_PREVIEW[id] }} />
                    {BACKDROPS[id].label}
                  </button>
                ))}
              </div>
              {inv.backdrop === "photo" && !data.photoUrl && <p className="mt-2 text-xs text-amber-700">Add a cover photo in Website to use it here.</p>}
          </Panel>

          {/* 4. Envelope */}
          <Panel n={num()} title="Envelope">
            <TextField label="Written on the envelope" value={inv.envelopeText} maxLength={80} onChange={(v) => look("envelope", { envelopeText: v })} />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ENVELOPE_CHIPS.map((c) => (
                <button key={c} type="button" onClick={() => look("envelope", { envelopeText: c })} className="rounded-full bg-stone-100 px-3 py-1 text-xs hover:bg-stone-200">{c}</button>
              ))}
            </div>
            <p className="mt-1 text-xs text-stone-500"><code className="rounded bg-stone-100 px-1">{"{guest}"}</code> becomes each guest&rsquo;s name, e.g. &ldquo;{envelopeWords(inv.envelopeText, data.guestName)}&rdquo;.</p>

            <p className="mb-2 mt-5 text-sm font-medium">Handwriting</p>
            <div className="flex flex-wrap gap-2">
              {ENVELOPE_FONTS.map((f) => (
                <FontChip key={f} label={f} font={f} active={inv.envelopeFont === f} sample={envelopeWords(inv.envelopeText, data.guestName)} onClick={() => look("envelope", { envelopeFont: f })} />
              ))}
            </div>

            <p className="mb-2 mt-5 text-sm font-medium">Paper</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ENVELOPES) as EnvelopeId[]).map((id) => (
                <button key={id} type="button" title={ENVELOPES[id].label} onClick={() => look("envelope", { envelope: id, envelopeColor: "" })}
                  className={`h-10 w-14 rounded-md shadow-sm ring-offset-2 transition ${!inv.envelopeColor && inv.envelope === id ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:scale-105"}`}
                  style={{ background: `linear-gradient(180deg, ${ENVELOPES[id].paper}, ${ENVELOPES[id].shade})` }} />
              ))}
              <label title="Any color"
                className={`relative h-10 w-14 cursor-pointer overflow-hidden rounded-md shadow-sm ring-offset-2 transition ${inv.envelopeColor ? "ring-2 ring-aubergine" : "ring-1 ring-stone-300 hover:scale-105"}`}
                style={{ background: inv.envelopeColor ? `linear-gradient(180deg, ${envelopePaper(inv).paper}, ${envelopePaper(inv).shade})` : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}>
                <input type="color" value={envelopePaper(inv).paper} onChange={(e) => look("envelope", { envelopeColor: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </div>
            {inv.envelopeColor && <p className="mt-1 text-xs text-stone-500">Your color: <code className="rounded bg-stone-100 px-1">{inv.envelopeColor}</code>. Tap the swatch again to change it.</p>}

            <p className="mb-2 mt-5 text-sm font-medium">Liner (inside the envelope)</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(LINERS) as LinerId[]).map((id) => (
                <button key={id} type="button" title={LINERS[id].label} onClick={() => { set({ liner: id }); setOpen(false); setReplay((r) => r + 1); }}
                  className={`h-10 w-14 rounded-md ring-offset-2 transition ${inv.liner === id ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:scale-105"}`}
                  style={{ background: linerBackground(id, inv.accentColor, envelopePaper(inv).paper, { photoUrl: data.photoUrl, initials: inv.initials }) }} />
              ))}
            </div>

            <p className="mb-2 mt-5 text-sm font-medium">Wax seal color</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SEALS) as SealId[]).map((id) => (
                <button key={id} type="button" title={SEALS[id].label} onClick={() => look("envelope", { seal: id, sealColor: "" })}
                  className={`size-10 rounded-full ring-offset-2 transition ${!inv.sealColor && inv.seal === id ? "ring-2 ring-aubergine" : "hover:scale-105"}`}
                  style={{ background: `radial-gradient(circle at 35% 30%, #ffffff66, ${SEALS[id].wax} 45%)` }} />
              ))}
              <label title="Any color"
                className={`relative size-10 cursor-pointer overflow-hidden rounded-full ring-offset-2 transition ${inv.sealColor ? "ring-2 ring-aubergine" : "ring-1 ring-stone-300 hover:scale-105"}`}
                style={{ background: inv.sealColor ? `radial-gradient(circle at 35% 30%, #ffffff66, ${sealWax(inv)} 45%)` : "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}>
                <input type="color" value={sealWax(inv)} onChange={(e) => look("envelope", { sealColor: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            </div>
            {inv.sealColor && <p className="mt-1 text-xs text-stone-500">Your color: <code className="rounded bg-stone-100 px-1">{inv.sealColor}</code>. Tap the swatch again to change it.</p>}

            <p className="mb-2 mt-5 text-sm font-medium">Pressed into the seal</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SEAL_MARKS) as SealMark[]).map((id) => (
                <button key={id} type="button" onClick={() => look("envelope", { sealMark: id })}
                  className={`flex flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-xs ${inv.sealMark === id ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:ring-stone-400"}`}>
                  <SealPreview mark={id} wax={sealWax(inv)} logo={inv.sealImageUrl} initials={inv.initials} />
                  {SEAL_MARKS[id].label}
                </button>
              ))}
            </div>
            {inv.sealMark === "initials" && (
              <div className="mt-3 max-w-[180px]"><TextField label="Seal initials" value={inv.initials} maxLength={4} onChange={(v) => look("envelope", { initials: v })} /></div>
            )}
            {inv.sealMark === "logo" && (
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                {inv.sealImageUrl
                  ? <span className="text-stone-600">{s.sealImageUrl ? "Using the logo you uploaded for the seal." : "Using your wedding logo from Website."}</span>
                  : <span className="text-amber-700">No logo yet — upload one (or add it in Website).</span>}
                <label className="cursor-pointer rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold hover:bg-stone-200">
                  {busy === "seal" ? "Uploading…" : inv.sealImageUrl ? "Use a different logo" : "Upload a logo"}
                  <input type="file" accept="image/png,image/svg+xml,image/webp" className="sr-only" onChange={async (e) => {
                    const f = e.target.files?.[0]; e.target.value = "";
                    if (f) { const url = await upload(f, "seal"); if (url) look("envelope", { sealImageUrl: url, sealMark: "logo" }); }
                  }} />
                </label>
                {s.sealImageUrl && siteLogoUrl && (
                  <button type="button" onClick={() => look("envelope", { sealImageUrl: "" })} className="text-xs text-stone-600 underline">Use my website logo</button>
                )}
                <p className="basis-full text-xs text-stone-500">Looks best with a transparent PNG or SVG — the logo is pressed into the wax.</p>
              </div>
            )}

            <p className="mb-2 mt-5 text-sm font-medium">Postage stamp</p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(STAMPS) as StampId[]).map((id) => (
                <button key={id} type="button" onClick={() => look("envelope", { stamp: id })} title={STAMPS[id].label}
                  className={`flex flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-xs ${inv.stamp === id ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:ring-stone-400"}`}>
                  {id === "none" ? <span className="grid h-9 w-8 place-items-center text-stone-400">—</span>
                    : <span className="block h-9 w-8 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${svgDataUri(stampSvg(id, inv.accentColor))}")` }} />}
                  {STAMPS[id].label}
                </button>
              ))}
            </div>
          </Panel>

          {/* 5. Music */}
          <Panel n={num()} title="Music">
            <p className="text-sm text-stone-600">Plays when the guest opens the envelope. Upload an MP3 of a song you have the rights to use.</p>
            {inv.musicUrl ? (
              <div className="mt-3 space-y-3">
                <audio src={inv.musicUrl} controls className="w-full" />
                <TextField label="Song name (optional)" value={inv.musicTitle} maxLength={80} onChange={(v) => set({ musicTitle: v })} />
                <button type="button" onClick={() => set({ musicUrl: "", musicTitle: "" })} className="text-sm text-red-700 underline">Remove music</button>
              </div>
            ) : (
              <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 px-4 py-6 text-sm font-semibold hover:border-stone-400">
                {busy === "music" ? "Uploading…" : "♫ Upload a song (MP3, up to 15 MB)"}
                <input type="file" accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/wav" className="sr-only" onChange={async (e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (f) { const url = await upload(f, "music"); if (url) set({ musicUrl: url, musicTitle: f.name.replace(/\.[^.]+$/, "") }); }
                }} />
              </label>
            )}
            <p className="mt-2 text-xs text-stone-500">Need a song? Free, licensed music: Pixabay Music or the YouTube Audio Library.</p>
          </Panel>
        </fieldset>

        {/* Live preview */}
        <div className="xl:sticky xl:top-20 xl:self-start">
          <div className="mx-auto w-full max-w-[400px]">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-stone-500">
              <span>Live preview</span>
              <span className="flex gap-3 normal-case tracking-normal">
                <button type="button" onClick={() => { setOpen(false); setReplay((r) => r + 1); }} className="underline">Envelope</button>
                <button type="button" onClick={() => { setOpen(true); setReplay((r) => r + 1); }} className="underline">Card</button>
              </span>
            </div>
            <div className="relative h-[720px] overflow-y-auto overflow-x-hidden rounded-[36px] border-[10px] border-stone-900 bg-white shadow-2xl">
              <Invitation key={`${replay}-${open}`} data={data} inv={inv} embed startOpen={open} />
            </div>
            <p className="mt-2 text-center text-xs text-stone-500">Tap the envelope in the preview to watch it open.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Panel({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold tracking-tight">
        <span className="grid size-7 place-items-center rounded-full bg-marigold text-sm text-aubergine">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

function TextField({ label, value, onChange, placeholder, maxLength = 160 }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 focus:border-aubergine focus:bg-white focus:outline-none" />
    </label>
  );
}

function Swatches({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {colors.map((c) => (
        <button key={c} type="button" title={c} onClick={() => onPick(c)}
          className={`size-9 rounded-full ring-offset-2 transition ${value.toLowerCase() === c ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:scale-110"}`} style={{ background: c }} />
      ))}
      <label className="relative grid size-9 cursor-pointer place-items-center overflow-hidden rounded-full text-xs ring-1 ring-stone-300" title="Any color"
        style={{ background: "conic-gradient(red, yellow, lime, aqua, blue, magenta, red)" }}>
        <input type="color" value={value} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function DesignTile({ id, hosts, active, onClick }: { id: DesignId; hosts: string; active: boolean; onClick: () => void }) {
  const d = DESIGNS[id];
  const dark = ["deco", "photo", "celestial"].includes(id);
  return (
    <button type="button" onClick={onClick} className={`group text-left transition ${active ? "" : "hover:-translate-y-0.5"}`}>
      <span className={`relative flex aspect-[3/4] flex-col items-center justify-center overflow-hidden rounded-xl p-3 text-center shadow-sm ring-offset-2 ${active ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200"}`}
        style={{ background: d.bg, color: dark ? "#f4eee2" : "#2a2622" }}>
        <span className="absolute inset-1.5 rounded-md border" style={{ borderColor: d.accent, opacity: id === "modern" || id === "watercolor" ? 0 : 0.6 }} />
        <span className="text-[8px] uppercase tracking-[.25em] opacity-60">You&rsquo;re invited</span>
        <span className="mt-1 text-lg leading-tight" style={{ fontFamily: `'${d.heading}', serif`, color: id === "foil" ? d.accent : undefined, fontSize: d.script ? 24 : 17 }}>{hosts}</span>
        <span className="mt-2 h-px w-8" style={{ background: d.accent }} />
      </span>
      <span className="mt-1.5 block text-center text-xs font-semibold">{d.label}</span>
    </button>
  );
}

function Chips<T extends string>({ options, value, onPick, render }: { options: Record<T, { label: string }>; value: T; onPick: (id: T) => void; render?: (id: T) => React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(Object.keys(options) as T[]).map((id) => (
        <button key={id} type="button" onClick={() => onPick(id)}
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm transition ${value === id ? "bg-aubergine text-linen" : "bg-stone-100 hover:bg-stone-200"}`}>
          {render?.(id)}{options[id].label}
        </button>
      ))}
    </div>
  );
}

function FontChip({ label, font, sample, active, onClick }: { label: string; font: string; sample: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title={label}
      className={`flex min-w-[118px] flex-col items-start rounded-xl px-3 py-2 text-left transition ${active ? "ring-2 ring-aubergine" : "ring-1 ring-stone-200 hover:ring-stone-400"}`}>
      <span className="max-w-[150px] truncate text-xl leading-tight" style={{ fontFamily: `'${font}', serif` }}>{sample || "Your names"}</span>
      <span className="text-[11px] text-stone-500">{label}</span>
    </button>
  );
}

function ShapeIcon({ id }: { id: ShapeId }) {
  const common = { width: 16, height: 20, viewBox: "0 0 16 20", fill: "none", stroke: "currentColor", strokeWidth: 1.4 } as const;
  switch (id) {
    case "rounded": return <svg {...common}><rect x="1" y="1" width="14" height="18" rx="4" /></svg>;
    case "arch": return <svg {...common}><path d="M1 19V8a7 7 0 0 1 14 0v11z" /></svg>;
    case "scallop": return <svg {...common}><path d="M2 3a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0v14a1.5 1.5 0 0 1-3 0 1.5 1.5 0 0 1-3 0 1.5 1.5 0 0 1-3 0 1.5 1.5 0 0 1-3 0z" /></svg>;
    case "deckle": return <svg {...common}><path d="M1 1l3 .6 3-.5 3 .6 3-.5 2 .4-.4 3 .5 3-.5 3 .5 3-.4 3 .3 2-3-.5-3 .6-3-.6-3 .5-2-.4.4-3-.5-3 .5-3-.4-3z" /></svg>;
    case "ticket": return <svg {...common}><path d="M1 1h14v7a2 2 0 0 0 0 4v7H1v-7a2 2 0 0 0 0-4z" /></svg>;
    default: return <svg {...common}><rect x="1" y="1" width="14" height="18" /></svg>;
  }
}

function SealPreview({ mark, wax, logo, initials }: { mark: SealMark; wax: string; logo: string; initials: string }) {
  const deep = `color-mix(in srgb, ${wax} 60%, #000)`;
  return (
    <span className="relative grid size-11 place-items-center rounded-full shadow" style={{ background: `radial-gradient(circle at 35% 30%, #ffffff55, ${wax} 45%, color-mix(in srgb, ${wax} 70%, #000))` }}>
      {mark === "logo" ? (
        logo ? <i className="block size-7" style={{ background: deep, maskImage: `url("${logo}")`, WebkitMaskImage: `url("${logo}")`, maskSize: "contain", WebkitMaskSize: "contain", maskRepeat: "no-repeat", WebkitMaskRepeat: "no-repeat", maskPosition: "center", WebkitMaskPosition: "center" }} />
          : <span className="text-[10px] text-white/80">logo</span>
      ) : mark === "initials" ? (
        <span className="text-xs text-white/85" style={{ fontFamily: "Georgia, serif" }}>{initials}</span>
      ) : (
        <svg viewBox="0 0 100 100" className="size-6" style={{ fill: deep }}><path d={SEAL_PATHS[mark]} /></svg>
      )}
    </span>
  );
}
