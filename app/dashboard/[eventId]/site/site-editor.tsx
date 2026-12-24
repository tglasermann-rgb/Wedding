"use client";
import { useEffect, useMemo, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { defaultMenuLabel, inMenu, MAX_MENU_LINKS, NO_MENU, safeHref, SECTION_LABELS, videoEmbed, type SectionType, type SiteSection } from "@/lib/site/schema";
import {
  BODY_FONTS, FONT_NAMES, FONTS, fontsHref, fontStack, resolveStyle, TEMPLATE_IDS, TEMPLATES,
  type FontName, type Palette, type SiteStyle, type Template, type TemplateId,
} from "@/lib/site/templates";
import type { SessionRow } from "@/lib/types";
import { SiteSections, type SiteEvent } from "@/components/site/sections";
import { Input, Textarea } from "@/components/ui";
import { saveSite } from "./actions";

type FullStyle = Required<SiteStyle>;
type State = { templateId: TemplateId; published: boolean; sections: SiteSection[]; style: FullStyle };

const NEW: Record<SectionType, () => SiteSection> = {
  hero: () => ({ id: crypto.randomUUID(), type: "hero", title: "", subtitle: "", imageUrl: "" }),
  banner: () => ({ id: crypto.randomUUID(), type: "banner", imageUrl: "", mobileImageUrl: "", title: "", subtitle: "", height: "tall", align: "center", shade: 30, buttonLabel: "", buttonUrl: "", buttonColor: "", buttonFill: "", button2Label: "", button2Url: "" }),
  quote: () => ({ id: crypto.randomUUID(), type: "quote", text: "", author: "" }),
  photos: () => ({ id: crypto.randomUUID(), type: "photos", images: [], shape: "portrait", wide: false }),
  cta: () => ({ id: crypto.randomUUID(), type: "cta", title: "", text: "", tone: "accent", buttonLabel: "RSVP", buttonUrl: "#rsvp", buttonColor: "", buttonFill: "" }),
  cards: () => ({ id: crypto.randomUUID(), type: "cards", title: "Things to do", items: [{ ...BLANK_CARD }, { ...BLANK_CARD }, { ...BLANK_CARD }] }),
  video: () => ({ id: crypto.randomUUID(), type: "video", title: "", url: "", caption: "" }),
  story: () => ({ id: crypto.randomUUID(), type: "story", title: "Our story", items: [{ ...BLANK_MOMENT }, { ...BLANK_MOMENT }] }),
  split: () => ({ id: crypto.randomUUID(), type: "split", imageUrl: "", side: "left", eyebrow: "", title: "Welcome!", body: "", buttonLabel: "", buttonUrl: "", buttonColor: "", buttonFill: "" }),
  countdown: () => ({ id: crypto.randomUUID(), type: "countdown" }),
  text: () => ({ id: crypto.randomUUID(), type: "text", title: "Our story", body: "" }),
  schedule: () => ({ id: crypto.randomUUID(), type: "schedule", title: "Schedule" }),
  gifts: () => ({ id: crypto.randomUUID(), type: "gifts", title: "Registry", text: "", links: [] }),
  gallery: () => ({ id: crypto.randomUUID(), type: "gallery", title: "Gallery", images: [] }),
  faq: () => ({ id: crypto.randomUUID(), type: "faq", title: "Good to know", items: [] }),
  rsvp: () => ({ id: crypto.randomUUID(), type: "rsvp", title: "RSVP", text: "" }),
  travel: () => ({ id: crypto.randomUUID(), type: "travel", title: "Travel & stay", text: "", hotels: [{ ...BLANK_HOTEL }], gettingThere: "" }),
};
const BLANK_CARD = { imageUrl: "", title: "", text: "", buttonLabel: "", buttonUrl: "", buttonColor: "", buttonFill: "" };
const BLANK_MOMENT = { date: "", title: "", text: "", imageUrl: "" };
const BLANK_HOTEL = { name: "", address: "", url: "", code: "", deadline: "", note: "" };
const SECTION_ICON: Record<SectionType, string> = { hero: "✦", banner: "▬", split: "◧", quote: "❝", photos: "▥", cta: "➜", cards: "▤", video: "▶", story: "⋮", countdown: "◷", text: "¶", schedule: "⌖", gifts: "♡", gallery: "▦", faq: "?", rsvp: "✉", travel: "✈" };
/** Free layout blocks, offered first and drawn as little diagrams. */
const LAYOUT_BLOCKS: { type: SectionType; hint: string }[] = [
  { type: "split", hint: "Photo on one side, words and a button on the other" },
  { type: "banner", hint: "A photo the full width of the screen" },
  { type: "photos", hint: "Two to four photos side by side" },
  { type: "cards", hint: "Columns with a photo, title and link each" },
  { type: "quote", hint: "One big sentence or a quote" },
  { type: "cta", hint: "A colored band with a button" },
  { type: "story", hint: "Your moments in order: how you met…" },
  { type: "video", hint: "A YouTube or Vimeo video" },
];
const COLOR_LABELS: [keyof Palette, string][] = [["bg", "Background"], ["fg", "Text"], ["accent", "Accent"], ["muted", "Soft fill"]];

/** Switching template resets colors and fonts; the couple's logo stays. */
const templateStyle = (t: Template, logoUrl: string): FullStyle => ({ palette: t.palettes[0].palette, headingFont: t.headingFont, bodyFont: t.bodyFont, overlay: t.overlay, logoUrl });

export function SiteEditor({ eventId, canEdit, event, sessions, initial }: {
  eventId: string; canEdit: boolean; event: SiteEvent; sessions: SessionRow[]; initial: State;
}) {
  const [s, setS] = useState<State>(initial);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"design" | "content">("design");
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [open, setOpen] = useState<string | null>(null);
  const [scratch, setScratch] = useState<"ask" | State | null>(null);

  const update = (fn: (s: State) => State) => { setS(fn); setDirty(true); setMsg(null); };
  const setStyle = (p: Partial<FullStyle>) => update((st) => ({ ...st, style: { ...st.style, ...p } }));
  const patch = (id: string, p: Partial<SiteSection>) => update((st) => ({ ...st, sections: st.sections.map((x) => (x.id === id ? ({ ...x, ...p } as SiteSection) : x)) }));
  /** Empty page on the Blank canvas design; the logo stays. Nothing is lost until Save, and Undo brings it back. */
  const startFromScratch = () => {
    const before = s;
    update((st) => ({ ...st, templateId: "canvas", style: templateStyle(TEMPLATES.canvas, st.style.logoUrl), sections: [] }));
    setOpen(null); setScratch(before);
  };
  const addBlock = (k: SectionType) => { const n = NEW[k](); update((st) => ({ ...st, sections: [...st.sections, n] })); setOpen(n.id); setScratch(null); };
  const anchors = s.sections.filter((x) => !x.hidden && x.type !== "countdown").map((x) => ({
    href: x.type === "rsvp" ? "#rsvp" : x.type === "hero" ? "#top" : `#${x.id}`,
    label: x.type === "hero" ? "Top of the page" : ("title" in x && x.title) || SECTION_LABELS[x.type],
  }));
  const resolved = useMemo(() => resolveStyle(s.templateId, s.style), [s.templateId, s.style]);
  const visible = useMemo(() => s.sections.filter((x) => !x.hidden), [s.sections]);
  const heroImage = (s.sections.find((x) => x.type === "hero") as { imageUrl?: string } | undefined)?.imageUrl || "";
  const names = (s.sections.find((x) => x.type === "hero") as { title?: string } | undefined)?.title || event.hosts || event.title;

  const save = (published = s.published) => start(async () => {
    try {
      const r = await saveSite(eventId, { ...s, published });
      if (!r.ok) { setMsg({ ok: false, text: r.message }); return; }
      setS((st) => ({ ...st, published }));
      setDirty(false);
      setMsg({ ok: true, text: published && !s.published ? "Published — your site is live!" : "All changes saved" });
    } catch { setMsg({ ok: false, text: "Couldn't save — please reload the page and try again." }); }
  });

  // ⌘S / Ctrl+S saves; warn before leaving with unsaved edits.
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); if (canEdit) saveRef.current(); } };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", onKey); window.addEventListener("beforeunload", onLeave);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", onLeave); };
  }, [dirty, canEdit]);

  async function upload(file: File): Promise<string | null> {
    const sb = createClient();
    const path = `${eventId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
    const { error } = await sb.storage.from("event-assets").upload(path, file, { upsert: false });
    if (error) { setMsg({ ok: false, text: error.message }); return null; }
    return sb.storage.from("event-assets").getPublicUrl(path).data.publicUrl;
  }

  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.host), []);
  const url = `${origin}/${event.slug}`;

  return (
    <div className="-mx-4 -my-6 sm:-mx-6 lg:-mx-10 lg:-my-10">
      {/* All curated fonts, so the font picker can preview each one. */}
      <link rel="stylesheet" href={fontsHref(FONT_NAMES)} precedence="site-fonts" />

      {/* Top bar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-stone-200 bg-white/85 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mr-auto min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-bold tracking-tight">Website</h1>
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.published ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"}`}>{s.published ? "● Live" : "Draft"}</span>
          </div>
          <a href={`/${event.slug}?preview=1`} target="_blank" className="block truncate text-xs text-stone-500 hover:text-stone-800">{url} ↗</a>
        </div>
        <div className="flex rounded-full bg-stone-100 p-1 text-sm">
          {(["desktop", "phone"] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDevice(d)} className={`rounded-full px-3 py-1 capitalize transition ${device === d ? "bg-white shadow-sm" : "text-stone-500"}`}>{d === "desktop" ? "🖥 Desktop" : "📱 Phone"}</button>
          ))}
        </div>
        {msg && <span className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</span>}
        {dirty && !msg && <span className="text-sm text-stone-500">Unsaved changes</span>}
        {canEdit && <>
          <button type="button" disabled={pending || !dirty} onClick={() => save()} className="rounded-full border border-stone-300 px-4 py-2 text-sm font-medium transition hover:bg-stone-50 disabled:opacity-40">{pending ? "Saving…" : "Save"}</button>
          <button type="button" disabled={pending} onClick={() => save(!s.published)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${s.published ? "bg-stone-200 text-stone-700 hover:bg-stone-300" : "bg-marigold text-aubergine hover:bg-marigold-dark hover:text-white"}`}>{s.published ? "Unpublish" : "Publish"}</button>
        </>}
      </div>

      <div className="grid lg:grid-cols-[400px_1fr]">
        {/* Controls */}
        <aside className="border-b border-stone-200 bg-white lg:sticky lg:top-[65px] lg:h-[calc(100vh-65px)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <div className="sticky top-0 z-10 flex gap-1 border-b border-stone-100 bg-white p-2">
            {(["design", "content"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`flex-1 rounded-lg py-2 text-sm font-semibold capitalize transition ${tab === t ? "bg-aubergine text-linen" : "text-stone-500 hover:bg-stone-100"}`}>{t === "design" ? "Design" : "Content & order"}</button>
            ))}
          </div>
          <fieldset disabled={!canEdit} className="space-y-8 p-5">
            {tab === "design" ? <>
              <Group title="Template" hint="Pick a starting look. Your words and photos stay.">
                <div className="grid grid-cols-2 gap-3">
                  {TEMPLATE_IDS.map((id) => {
                    const t = TEMPLATES[id];
                    const on = s.templateId === id;
                    return (
                      <button key={id} type="button" onClick={() => update((st) => ({ ...st, templateId: id, style: templateStyle(t, st.style.logoUrl) }))}
                        className={`group overflow-hidden rounded-2xl border-2 text-left transition ${on ? "border-marigold shadow-lg shadow-marigold/20" : "border-transparent hover:border-stone-200"}`}>
                        <TemplateThumb t={t} names={names} image={heroImage} />
                        <div className="px-2.5 py-2">
                          <div className="flex items-center justify-between text-sm font-semibold">{t.name}{on && <span className="text-marigold-dark">✓</span>}</div>
                          <div className="truncate text-[11px] text-stone-500">{t.mood}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Group>

              <Group title="Colors">
                <div className="grid grid-cols-2 gap-2">
                  {TEMPLATES[s.templateId].palettes.map((p) => {
                    const on = JSON.stringify(p.palette) === JSON.stringify(s.style.palette);
                    return (
                      <button key={p.name} type="button" onClick={() => setStyle({ palette: p.palette })}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs font-medium transition ${on ? "border-aubergine ring-1 ring-aubergine" : "border-stone-200 hover:border-stone-400"}`}>
                        <span className="flex -space-x-1.5">{(["bg", "fg", "accent", "muted"] as const).map((k) => <span key={k} className="h-5 w-5 rounded-full border border-white shadow-sm" style={{ background: p.palette[k] }} />)}</span>
                        {p.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {COLOR_LABELS.map(([k, label]) => (
                    <label key={k} className="cursor-pointer text-center text-[11px] text-stone-500">
                      <span className="relative mx-auto mb-1 block h-10 w-10 overflow-hidden rounded-full border border-stone-200 shadow-inner" style={{ background: s.style.palette[k] }}>
                        <input type="color" value={s.style.palette[k]} onChange={(e) => setStyle({ palette: { ...s.style.palette, [k]: e.target.value } })} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                      </span>
                      {label}
                    </label>
                  ))}
                </div>
              </Group>

              <Group title="Heading font">
                <FontGrid value={s.style.headingFont} fonts={FONT_NAMES} sample={names} onPick={(f) => setStyle({ headingFont: f })} />
              </Group>
              <Group title="Body font">
                <FontGrid value={s.style.bodyFont} fonts={BODY_FONTS} sample="Join us for a weekend of love" small onPick={(f) => setStyle({ bodyFont: f })} />
              </Group>

              <Group title="Logo or monogram" hint="Shown on the cover, in the menu and footer, and at the top of your emails. A PNG works everywhere; email apps don't show SVG.">
                <ImageDrop url={s.style.logoUrl} upload={upload} contain onChange={(u) => setStyle({ logoUrl: u })} />
              </Group>

              <Group title="Cover photo" hint={s.sections.some((x) => x.type === "hero") ? "The first thing guests see." : "Your page has no Cover block. Add one in Content, or use a wide photo banner."}>
                {s.sections.some((x) => x.type === "hero") && <ImageDrop url={heroImage} upload={upload} onChange={(u) => { const h = s.sections.find((x) => x.type === "hero"); if (h) patch(h.id, { imageUrl: u }); }} />}
                {heroImage && (
                  <label className="mt-3 block text-xs text-stone-500">Photo darkness · {s.style.overlay}%
                    <input type="range" min={0} max={80} value={s.style.overlay} onChange={(e) => setStyle({ overlay: Number(e.target.value) })} className="mt-1 w-full accent-[#f29e38]" />
                  </label>
                )}
              </Group>
            </> : <>
              <div className="rounded-2xl bg-stone-50 p-3 text-xs text-stone-600">
                {scratch === "ask" ? <>
                  <p>This empties the page and switches to the <b>Blank canvas</b> design, so you can build it block by block. Nothing changes for guests until you save.</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={startFromScratch} className="rounded-full bg-aubergine px-3 py-1.5 font-semibold text-linen">Empty the page</button>
                    <button type="button" onClick={() => setScratch(null)} className="rounded-full px-3 py-1.5 font-medium hover:bg-stone-200">Cancel</button>
                  </div>
                </> : scratch ? <>
                  <p>Blank page ready. Add your first block below.</p>
                  <button type="button" onClick={() => { const prev = scratch; setScratch(null); update(() => prev); }} className="mt-2 font-semibold text-marigold-dark hover:underline">Undo, bring my sections back</button>
                </> : <>
                  <p>Want to design it yourself instead of a template?</p>
                  <button type="button" onClick={() => setScratch("ask")} className="mt-1 font-semibold text-marigold-dark hover:underline">Start from scratch →</button>
                </>}
              </div>
              <div>
              {s.sections.length ? <p className="mb-3 text-xs text-stone-500">Drag to reorder. Tap a block to edit it.</p>
                : <p className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">Your page is empty. Add blocks below and arrange them however you like.</p>}
              <SectionList
                sections={s.sections} open={open} setOpen={setOpen}
                onReorder={(sections) => update((st) => ({ ...st, sections }))}
                onToggle={(id) => { const x = s.sections.find((y) => y.id === id)!; patch(id, { hidden: !x.hidden }); }}
                onDelete={(id) => update((st) => ({ ...st, sections: st.sections.filter((x) => x.id !== id) }))}
                onPatch={patch}
                render={(sec) => <SectionFields sec={sec} patch={(p) => patch(sec.id, p)} upload={upload} palette={s.style.palette} anchors={anchors.filter((a) => a.href !== `#${sec.id}`)} />}
              />
              </div>
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Add a block</div>
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {LAYOUT_BLOCKS.map(({ type, hint }) => (
                    <button key={type} type="button" onClick={() => addBlock(type)} title={hint}
                      className="rounded-xl border border-dashed border-stone-300 p-2 text-left text-sm text-stone-600 transition hover:border-marigold hover:bg-marigold/5">
                      <BlockDiagram type={type} />
                      <div className="mt-1.5 font-medium">{SECTION_LABELS[type]}</div>
                      <div className="text-[11px] leading-snug text-stone-400">{hint}</div>
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(SECTION_LABELS) as SectionType[]).filter((k) => !LAYOUT_BLOCKS.some((b) => b.type === k) && (k !== "hero" || !s.sections.some((x) => x.type === "hero"))).map((k) => (
                    <button key={k} type="button" onClick={() => addBlock(k)}
                      className="flex items-center gap-2 rounded-xl border border-dashed border-stone-300 px-3 py-2 text-sm text-stone-600 transition hover:border-marigold hover:bg-marigold/5">
                      <span className="w-4 text-center text-marigold-dark">{SECTION_ICON[k]}</span>{SECTION_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>
            </>}
          </fieldset>
        </aside>

        {/* Live preview */}
        <div className="bg-[radial-gradient(circle_at_1px_1px,#e4dcdd_1px,transparent_0)] bg-stone-100 [background-size:18px_18px] p-4 sm:p-8 lg:sticky lg:top-[65px] lg:h-[calc(100vh-65px)]">
          {device === "desktop" ? (
            <div className="mx-auto flex h-[78vh] max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl shadow-aubergine/15 ring-1 ring-stone-200 lg:h-full">
              <div className="flex items-center gap-2 border-b border-stone-200 bg-stone-50 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" /><span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" /><span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                <div className="mx-auto truncate rounded-md bg-white px-3 py-0.5 text-xs text-stone-500 ring-1 ring-stone-200">🔒 {url}</div>
              </div>
              <div className="flex-1 overflow-y-auto overscroll-contain">
                <SiteSections event={event} sessions={sessions} sections={visible} style={resolved} rsvp={null} invalidToken={false} preview vh="min(78vh, 820px)" device="desktop" />
              </div>
            </div>
          ) : (
            <div className="mx-auto h-[760px] max-h-full w-[390px] max-w-full overflow-hidden rounded-[3rem] border-[10px] border-aubergine bg-aubergine shadow-2xl shadow-aubergine/30">
              <div className="h-full overflow-y-auto overscroll-contain rounded-[2.3rem] [scrollbar-width:none]">
                <SiteSections event={event} sessions={sessions} sections={visible} style={resolved} rsvp={null} invalidToken={false} preview vh="740px" device="phone" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-display text-sm font-bold tracking-tight">{title}</h3>
      {hint && <p className="mb-3 text-xs text-stone-500">{hint}</p>}
      <div className={hint ? "" : "mt-3"}>{children}</div>
    </section>
  );
}

/** Miniature of each template's cover, drawn with the template's own palette and fonts. */
function TemplateThumb({ t, names, image }: { t: Template; names: string; image: string }) {
  const p = t.palettes[0].palette;
  const f = fontStack(t.headingFont);
  const photo = image ? { backgroundImage: `url(${image})`, backgroundSize: "cover", backgroundPosition: "center" } : null;
  const parts = names.split(/\s+(?:&|and|y|\+)\s+/i);
  const short = parts.length === 2 ? `${parts[0]} & ${parts[1]}` : names;
  const base: CSSProperties = { background: p.bg, color: p.fg, fontFamily: f };
  switch (t.id) {
    case "canvas":
      return (
        <div className="flex aspect-[4/3] flex-col gap-1 p-2" style={base}>
          <div className="grid flex-1 grid-cols-2 items-center gap-1.5">
            <div className="h-full rounded-sm" style={photo ?? { background: p.muted }} />
            <div className="min-w-0">
              <div className="truncate text-[11px] leading-tight">{short}</div>
              <div className="mt-1 h-1 w-full rounded-full opacity-20" style={{ background: p.fg }} />
              <div className="mt-0.5 h-1 w-3/4 rounded-full opacity-20" style={{ background: p.fg }} />
              <div className="mt-1.5 h-2.5 w-10 rounded-full" style={{ background: p.accent }} />
            </div>
          </div>
          <div className="h-[30%] rounded-sm border border-dashed" style={{ borderColor: `${p.fg}40` }} />
        </div>
      );
    case "editorial":
      return (
        <div className="relative flex aspect-[4/3] flex-col justify-end p-3" style={{ ...base, ...(photo ?? { background: `linear-gradient(160deg, ${p.accent}, #1b1714)` }), color: "#fff" }}>
          <div className="absolute inset-0 bg-black/25" />
          <div className="relative text-[7px] uppercase tracking-[.25em] opacity-80" style={{ fontFamily: "system-ui" }}>The wedding of</div>
          <div className="relative truncate text-[22px] uppercase leading-none tracking-tight">{parts[0]}</div>
          {parts[1] && <div className="relative truncate text-[22px] uppercase leading-none tracking-tight"><i className="text-[12px] normal-case">&amp; </i>{parts[1]}</div>}
        </div>
      );
    case "garden":
      return (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-1.5" style={base}>
          <div className="h-12 w-9 rounded-t-full border p-0.5" style={{ borderColor: p.accent }}>
            <div className="h-full w-full rounded-t-full" style={photo ?? { background: p.muted }} />
          </div>
          <div className="truncate px-2 text-[15px] italic">{short}</div>
          <div className="h-px w-8" style={{ background: p.accent }} />
        </div>
      );
    case "minimal":
      return (
        <div className="grid aspect-[4/3] grid-cols-2" style={base}>
          <div className="flex flex-col justify-end p-2.5">
            {parts.map((x, i) => <div key={i} className="truncate text-[15px] font-bold leading-[.95] tracking-tight">{x}{i === 0 && parts.length === 2 && <span style={{ color: p.accent }}> +</span>}</div>)}
            <div className="mt-1.5 text-[8px] font-semibold tabular-nums">06.14.27</div>
          </div>
          <div style={photo ?? { background: p.muted }} />
        </div>
      );
    case "golden":
      return (
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden text-center" style={{ ...base, ...(photo ?? {}), color: photo ? "#fff" : p.fg }}>
          {photo ? <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${p.accent}aa, #0005 60%, #000a)` }} />
            : <div className="absolute h-28 w-28 rounded-full" style={{ background: `radial-gradient(circle, ${p.accent}, ${p.accent}55 40%, transparent 70%)` }} />}
          <div className="relative truncate px-2 text-[17px] italic leading-tight">{short}</div>
        </div>
      );
    case "midnight":
      return (
        <div className="relative flex aspect-[4/3] items-center justify-center p-3" style={{ ...base, ...(photo ?? {}) }}>
          {photo && <div className="absolute inset-0" style={{ background: `${p.bg}cc` }} />}
          <div className="relative flex h-full w-full flex-col items-center justify-center border text-center outline outline-1 outline-offset-2" style={{ borderColor: p.accent, outlineColor: `${p.accent}66`, color: p.accent }}>
            <div className="text-[5px] uppercase tracking-[.3em]" style={{ color: p.fg }}>Together with their families</div>
            <div className="mt-1 truncate px-1 text-[12px] uppercase tracking-[.12em]">{short}</div>
            <div className="mt-1 text-[8px]">◆</div>
          </div>
        </div>
      );
    case "riviera":
      return (
        <div className="flex aspect-[4/3] flex-col" style={base}>
          <div className="h-2.5 shrink-0" style={{ background: `radial-gradient(circle at 5px 5px, #efc53f 0 1.6px, ${p.accent} 2px 3.6px, transparent 4px) 0 0 / 10px 10px, ${p.bg}`, borderBlock: `1px solid ${p.accent}` }} />
          <div className="grid flex-1 grid-cols-[1.2fr_1fr] items-center gap-1.5 px-2.5">
            <div className="min-w-0">
              <div className="text-[11px] leading-none" style={{ color: p.accent, fontFamily: fontStack("Italianno") }}>We&rsquo;re getting married</div>
              {parts.map((x, i) => <div key={i} className="truncate text-[14px] leading-[1.05]">{i === 1 && <span style={{ color: p.accent, fontFamily: fontStack("Italianno") }}>&amp; </span>}{x}</div>)}
            </div>
            <div className="h-[80%] rounded-t-full p-[3px]" style={{ background: p.accent }}>
              <div className="h-full w-full rounded-t-full" style={photo ?? { background: p.muted }} />
            </div>
          </div>
          <div className="h-2.5 shrink-0" style={{ background: `radial-gradient(circle at 5px 5px, #efc53f 0 1.6px, ${p.accent} 2px 3.6px, transparent 4px) 0 0 / 10px 10px, ${p.bg}`, borderBlock: `1px solid ${p.accent}` }} />
        </div>
      );
    case "vintage":
      return (
        <div className="flex aspect-[4/3] items-center justify-center p-2" style={{ ...base, background: p.muted }}>
          <div className="flex h-full w-[78%] flex-col items-center justify-center gap-1 outline outline-1 outline-offset-[-4px]" style={{ background: p.bg, outlineColor: p.accent }}>
            <div className="h-9 w-7 rounded-[50%] p-[2px]" style={{ border: `1px solid ${p.accent}` }}>
              <div className="h-full w-full rounded-[50%]" style={photo ? { ...photo, filter: "sepia(.3)" } : { background: p.muted }} />
            </div>
            <div className="max-w-full truncate px-1 text-[12px] italic leading-none">{short}</div>
            <div className="text-[7px] leading-none" style={{ color: p.accent }}>~ ❦ ~</div>
          </div>
        </div>
      );
    case "boho":
      return (
        <div className="relative flex aspect-[4/3] flex-col items-center justify-end overflow-hidden pb-2" style={base}>
          <div className="absolute top-2 h-14 w-14 rounded-full" style={{ background: `${p.accent}22` }} />
          <div className="relative h-12 w-9">
            <div className="absolute -inset-x-2 -top-2 bottom-1/2 rounded-t-full" style={{ border: `3px solid ${p.accent}`, borderBottom: 0 }} />
            <div className="absolute -inset-x-1 -top-1 bottom-1/2 rounded-t-full" style={{ border: `2px solid ${p.accent}88`, borderBottom: 0 }} />
            <div className="absolute inset-0 rounded-t-full border-2" style={{ borderColor: p.bg, ...(photo ?? { background: p.muted }) }} />
          </div>
          <div className="relative mt-1 max-w-full truncate px-2 text-[13px] leading-none">{parts[0]}{parts[1] && <><span style={{ color: p.accent, fontFamily: fontStack("Sacramento") }}> &amp; </span>{parts[1]}</>}</div>
        </div>
      );
    case "romantic":
      return (
        <div className="relative flex aspect-[4/3] items-center overflow-hidden px-2" style={base}>
          <div className="absolute -left-3 -top-3 h-9 w-9 rounded-full" style={{ background: `radial-gradient(circle, ${p.accent}bb 0 22%, ${p.accent}55 23% 48%, ${p.accent}22 49% 70%, transparent 71%)` }} />
          <div className="absolute -bottom-3 -right-2 h-10 w-10 rounded-full" style={{ background: `radial-gradient(circle, ${p.accent}bb 0 22%, ${p.accent}55 23% 48%, ${p.accent}22 49% 70%, transparent 71%)` }} />
          <div className="relative ml-auto mr-2 h-[74%] w-[38%] rounded-t-[3rem]" style={photo ?? { background: p.muted }}>
            <div className="absolute inset-0 translate-x-1 translate-y-1 rounded-t-[3rem] border" style={{ borderColor: p.accent }} />
          </div>
          <div className="absolute left-2 right-[30%] top-1/2 -translate-y-1/2 text-[20px] leading-[.85]" style={{ fontFamily: fontStack("Allura") }}>
            <div className="truncate">{parts[0]}</div>
            {parts[1] && <div className="truncate pl-3"><span style={{ color: p.accent }}>&amp;</span> {parts[1]}</div>}
          </div>
        </div>
      );
    case "ginkgo": {
      const leaf = `color-mix(in oklab, ${p.accent} 40%, ${p.bg})`;
      const fan = (x: number, y: number, a: number, k: number) => (
        <g transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}><path d="M0 0 V-6 M0 -6 C-3 -8 -8 -10 -11 -13 C-10 -17 -6 -20 -1.5 -20 L0 -17 L1.5 -20 C6 -20 10 -17 11 -13 C8 -10 3 -8 0 -6Z" fill={leaf} stroke={leaf} strokeWidth=".8" /></g>
      );
      return (
        <div className="relative flex aspect-[4/3] flex-col justify-center overflow-hidden px-3" style={base}>
          <svg viewBox="0 0 60 45" className="absolute inset-0 h-full w-full" style={{ filter: "drop-shadow(-.5px -.5px 0 #fff) drop-shadow(.6px .8px .6px #4a3c1440)" }} aria-hidden>
            <path d="M62 -1 Q53 4 47 11" stroke={leaf} strokeWidth=".55" fill="none" />
            {fan(56, 3, -125, .3)}{fan(52, 5, -30, .28)}{fan(49, 8, -145, .26)}{fan(47, 11, -85, .27)}
            {fan(2, 44, 40, .3)}{fan(7, 45, 5, .24)}{fan(59, 44, -40, .28)}
          </svg>
          <div className="relative truncate text-[15px] font-medium uppercase leading-[.95]">{parts[0]}{parts[1] && <> <i style={{ fontFamily: fontStack("Cormorant Garamond") }} className="normal-case">&amp;</i> {parts[1]}</>}</div>
          <div className="relative mt-1.5 h-px w-6" style={{ background: p.accent }} />
          <div className="relative mt-1 text-[8px] tracking-wide opacity-80">Saturday, June 14, 2027</div>
        </div>
      );
    }
    case "tropical":
      return (
        <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden text-center" style={{ ...base, ...(photo ?? { background: `linear-gradient(180deg, ${p.muted}, ${p.bg})` }), color: photo ? "#fff" : p.fg }}>
          {photo ? <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, #0006, ${p.accent}55, #0006)` }} />
            : <div className="absolute h-20 w-20 rounded-full" style={{ background: "radial-gradient(circle, #f6c77a99, #f6c77a33 45%, transparent 70%)" }} />}
          <svg viewBox="0 0 40 40" className="absolute -left-2 -top-2 h-12 w-12" aria-hidden><path d="M2 38 Q10 12 38 4" stroke={photo ? "#06201acc" : `${p.accent}88`} strokeWidth="1.5" fill="none" />{[8, 12, 16, 20, 24, 28].map((x, i) => <path key={i} d={`M${x} ${36 - i * 5.4} l${8 - i * .4} ${-2 - i * .3} M${x} ${36 - i * 5.4} l${-2 + i * .2} ${-9 + i * .6}`} stroke={photo ? "#06201acc" : `${p.accent}88`} strokeWidth="2.2" strokeLinecap="round" />)}</svg>
          <div className="relative max-w-full truncate px-3 text-[12px] uppercase tracking-[.14em]">{short}</div>
          <svg viewBox="0 0 100 12" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-3 w-full" aria-hidden><path d="M0 6 C15 0 30 0 50 6 S85 12 100 5 V12 H0Z" fill={p.bg} /></svg>
        </div>
      );
  }
}

function FontGrid({ value, fonts, sample, small, onPick }: { value: FontName; fonts: FontName[]; sample: string; small?: boolean; onPick: (f: FontName) => void }) {
  return (
    <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1">
      {fonts.map((f) => (
        <button key={f} type="button" onClick={() => onPick(f)}
          className={`rounded-xl border px-3 py-2.5 text-left transition ${value === f ? "border-aubergine bg-aubergine text-linen" : "border-stone-200 hover:border-stone-400"}`}>
          <div className={`truncate ${small ? "text-sm" : "text-lg leading-tight"}`} style={{ fontFamily: fontStack(f) }}>{small ? sample : sample.split(/\s+/).slice(0, 3).join(" ")}</div>
          <div className={`mt-0.5 text-[10px] uppercase tracking-wider ${value === f ? "text-linen/60" : "text-stone-400"}`}>{f} · {FONTS[f].kind}</div>
        </button>
      ))}
    </div>
  );
}

function ImageDrop({ url, upload, onChange, contain, tall }: { url: string; upload: (f: File) => Promise<string | null>; onChange: (u: string) => void; contain?: boolean; tall?: boolean }) {
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const take = async (f?: File) => { if (!f) return; setBusy(true); const u = await upload(f); setBusy(false); if (u) onChange(u); };
  return (
    <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
      className={`relative flex ${tall ? "mx-auto aspect-[4/5] w-1/2" : "aspect-[16/9]"} cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed text-sm transition ${over ? "border-marigold bg-marigold/10" : "border-stone-300 hover:border-stone-400"}`}>
      {url && <img src={url} alt="" className={`absolute inset-0 h-full w-full ${contain ? "bg-stone-100 object-contain p-3" : "object-cover"}`} />}
      <span className={`relative rounded-full px-3 py-1.5 text-xs font-medium ${url ? "bg-white/90 shadow" : "text-stone-500"}`}>{busy ? "Uploading…" : url ? (contain ? "Replace logo" : "Replace photo") : contain ? "Drop your logo or click to upload" : "Drop a photo or click to upload"}</span>
      <input type="file" accept="image/*" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
      {url && !busy && <button type="button" onClick={(e) => { e.preventDefault(); onChange(""); }} className="absolute right-2 top-2 rounded-full bg-white/90 px-2 text-xs shadow">Remove</button>}
    </label>
  );
}

/** Whether a block is a link in the site's top menu, and under which name. */
function MenuFields({ sec, patch }: { sec: SiteSection; patch: (p: Partial<SiteSection>) => void }) {
  const on = inMenu(sec);
  return (
    <div className="space-y-1.5 rounded-xl bg-stone-50 p-2">
      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-600">
        <input type="checkbox" checked={on} onChange={(e) => patch({ inMenu: e.target.checked })} className="accent-[#f29e38]" />
        Show in the top menu
      </label>
      {on && <Input value={sec.menuLabel ?? ""} maxLength={40} placeholder={defaultMenuLabel(sec)} onChange={(e) => patch({ menuLabel: e.target.value })} />}
      {on && <p className="text-[11px] text-stone-400">Name in the menu. Leave empty to use the title. The menu shows the first {MAX_MENU_LINKS}.</p>}
    </div>
  );
}

function SectionList({ sections, open, setOpen, onReorder, onToggle, onDelete, onPatch, render }: {
  sections: SiteSection[]; open: string | null; setOpen: (id: string | null) => void; onPatch: (id: string, p: Partial<SiteSection>) => void;
  onReorder: (s: SiteSection[]) => void; onToggle: (id: string) => void; onDelete: (id: string) => void; render: (s: SiteSection) => ReactNode;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const move = (from: number, to: number) => { if (to < 0 || to >= sections.length || from === to) return; const a = [...sections]; const [x] = a.splice(from, 1); a.splice(to, 0, x); onReorder(a); };
  return (
    <ul className="space-y-2">
      {sections.map((sec, i) => {
        const title = "title" in sec && sec.title && sec.type !== "hero" ? sec.title : SECTION_LABELS[sec.type];
        const isOpen = open === sec.id;
        return (
          <li key={sec.id} draggable onDragStart={() => setDrag(sec.id)} onDragEnd={() => setDrag(null)}
            onDragOver={(e) => { e.preventDefault(); if (drag && drag !== sec.id) move(sections.findIndex((x) => x.id === drag), i); }}
            className={`rounded-2xl border bg-white transition ${drag === sec.id ? "scale-[.98] opacity-50" : ""} ${isOpen ? "border-marigold shadow-md" : "border-stone-200"} ${sec.hidden ? "opacity-60" : ""}`}>
            <div className="flex items-center gap-2 px-3 py-2.5">
              <span className="cursor-grab select-none text-stone-300 active:cursor-grabbing" aria-hidden>⠿</span>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-stone-100 text-sm text-marigold-dark">{SECTION_ICON[sec.type]}</span>
              <button type="button" onClick={() => setOpen(isOpen ? null : sec.id)} className="min-w-0 flex-1 text-left">
                <div className="truncate text-sm font-semibold">{title}</div>
                <div className="text-[11px] text-stone-400">{SECTION_LABELS[sec.type]}{sec.hidden ? " · hidden" : ""}</div>
              </button>
              <div className="flex items-center text-stone-400">
                <button type="button" title="Move up" onClick={() => move(i, i - 1)} className="rounded p-1 hover:bg-stone-100 hover:text-stone-700">↑</button>
                <button type="button" title="Move down" onClick={() => move(i, i + 1)} className="rounded p-1 hover:bg-stone-100 hover:text-stone-700">↓</button>
                <button type="button" title={sec.hidden ? "Show" : "Hide"} onClick={() => onToggle(sec.id)} className="rounded p-1 hover:bg-stone-100 hover:text-stone-700">{sec.hidden ? "◌" : "◉"}</button>
              </div>
            </div>
            {isOpen && (
              <div className="space-y-3 border-t border-stone-100 px-3 pb-3 pt-3">
                {render(sec)}
                {!NO_MENU.includes(sec.type) && !sec.hidden && <MenuFields sec={sec} patch={(p) => onPatch(sec.id, p)} />}
                {sec.type !== "hero" && <button type="button" onClick={() => onDelete(sec.id)} className="text-xs text-red-600 hover:underline">Delete section</button>}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const L = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block"><span className="mb-1 block text-xs font-medium text-stone-500">{label}</span>{children}</label>
);

type CardsSection = Extract<SiteSection, { type: "cards" }>;
type StorySection = Extract<SiteSection, { type: "story" }>;

/** Upload several photos at once, remove any, up to `max`. */
function PhotoPicker({ images, max, upload, onChange }: { images: string[]; max: number; upload: (f: File) => Promise<string | null>; onChange: (v: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="grid grid-cols-4 gap-2">
      {images.map((u, k) => (
        <div key={u + k} className="group relative aspect-square overflow-hidden rounded-lg">
          <img src={u} alt="" className="h-full w-full object-cover" />
          <button type="button" className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs shadow" onClick={() => onChange(images.filter((_, j) => j !== k))}>✕</button>
        </div>
      ))}
      {images.length < max && (
        <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-stone-300 text-xl text-stone-400 hover:border-marigold hover:text-marigold-dark">
          {busy ? "…" : "+"}
          <input type="file" accept="image/*" multiple className="sr-only" onChange={async (e) => {
            setBusy(true);
            const urls: string[] = [];
            for (const f of Array.from(e.target.files ?? []).slice(0, max - images.length)) { const u = await upload(f); if (u) urls.push(u); }
            setBusy(false);
            onChange([...images, ...urls]);
          }} />
        </label>
      )}
    </div>
  );
}

/** Mini wireframe of a layout block for the "Add a block" buttons. */
function BlockDiagram({ type }: { type: SectionType }) {
  const lines = <div className="space-y-1"><div className="h-1.5 w-10 rounded-full bg-stone-400" /><div className="h-1 w-12 rounded-full bg-stone-300" /><div className="h-1 w-9 rounded-full bg-stone-300" /><div className="mt-1.5 h-2.5 w-8 rounded-full bg-marigold" /></div>;
  const box = "rounded bg-stone-300";
  const card = "flex aspect-[2/1] items-center justify-center gap-1.5 rounded-lg bg-stone-100 p-1.5";
  if (type === "photos") return <div className={card}>{[0, 1, 2].map((k) => <div key={k} className={`h-full flex-1 ${box}`} />)}</div>;
  if (type === "cards") return <div className={card}>{[0, 1, 2].map((k) => <div key={k} className="flex h-full flex-1 flex-col gap-0.5"><div className={`flex-1 ${box}`} /><div className="h-1 w-3/4 rounded-full bg-stone-400" /><div className="h-1 w-1/2 rounded-full bg-stone-300" /></div>)}</div>;
  if (type === "quote") return <div className={`${card} flex-col`}><div className="font-serif text-lg leading-none text-marigold">&ldquo;</div><div className="h-1.5 w-16 rounded-full bg-stone-400" /><div className="h-1.5 w-12 rounded-full bg-stone-400" /></div>;
  if (type === "cta") return <div className="flex aspect-[2/1] flex-col items-center justify-center gap-1 rounded-lg bg-marigold/80 p-1.5"><div className="h-1.5 w-14 rounded-full bg-white" /><div className="h-1 w-10 rounded-full bg-white/70" /><div className="mt-0.5 h-2.5 w-8 rounded-full border border-white" /></div>;
  if (type === "story") return <div className={`${card} !justify-start pl-4`}><div className="relative h-full border-l-2 border-marigold/60">{[0, 1, 2].map((k) => <div key={k} className="relative mb-1.5 flex items-center gap-1.5 pl-2"><span className="absolute -left-[5px] h-2 w-2 rounded-full bg-marigold" /><div className="h-1 w-10 rounded-full bg-stone-400" /></div>)}</div></div>;
  if (type === "video") return <div className="grid aspect-[2/1] place-items-center rounded-lg bg-stone-700"><div className="grid h-6 w-9 place-items-center rounded-md bg-red-500 text-[10px] text-white">▶</div></div>;
  return type === "split" ? (
    <div className="grid aspect-[2/1] grid-cols-2 items-center gap-2 rounded-lg bg-stone-100 p-1.5"><div className="h-full rounded bg-stone-300" />{lines}</div>
  ) : (
    <div className="grid aspect-[2/1] place-items-center rounded-lg bg-gradient-to-br from-stone-400 to-stone-500 p-1.5"><div className="space-y-1"><div className="mx-auto h-1.5 w-14 rounded-full bg-white" /><div className="mx-auto h-1 w-9 rounded-full bg-white/70" /></div></div>
  );
}

function Choice<V extends string>({ value, options, onPick }: { value: V; options: [V, string][]; onPick: (v: V) => void }) {
  return (
    <div className="flex rounded-full bg-stone-100 p-1 text-xs">
      {options.map(([v, label]) => (
        <button key={v} type="button" onClick={() => onPick(v)} className={`flex-1 rounded-full px-2 py-1 transition ${value === v ? "bg-white font-semibold shadow-sm" : "text-stone-500"}`}>{label}</button>
      ))}
    </div>
  );
}

/** A banner with a photo puts its button on the picture (white unless the couple picks a color). */
const buttonOnPhoto = (sec: SiteSection) => sec.type === "banner" && !!sec.imageUrl;

/** One color of a block's button: the template's look ("" = Automatic), see-through (fill only), or a color of the couple's own. */
function ButtonColor({ label, auto, value, palette, clear, onPick }: { label: string; auto: string; value: string; palette: Palette; clear?: boolean; onPick: (c: string) => void }) {
  const swatches = [...new Set(["#ffffff", palette.accent, palette.fg, palette.bg, "#111111"].map((c) => c.toLowerCase()))];
  const ring = (on: boolean) => (on ? "ring-2 ring-aubergine ring-offset-1" : "");
  const own = value.startsWith("#") && !swatches.includes(value.toLowerCase());
  return (
    <L label={label}>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => onPick("")}
          className={`rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium ${ring(!value)}`}>{auto}</button>
        {clear && <button type="button" title="No fill" onClick={() => onPick("transparent")}
          className={`rounded-full border border-stone-300 px-2.5 py-1 text-[11px] font-medium ${ring(value === "transparent")}`}
          style={{ background: "repeating-conic-gradient(#e7e5e4 0 25%, #fff 0 50%) 0 0 / 8px 8px" }}>None</button>}
        {swatches.map((c) => (
          <button key={c} type="button" title={c} onClick={() => onPick(c)}
            className={`h-6 w-6 rounded-full border border-stone-300 shadow-sm ${ring(value.toLowerCase() === c)}`} style={{ background: c }} />
        ))}
        <label title="Any color" className={`relative h-6 w-6 cursor-pointer overflow-hidden rounded-full border border-stone-300 shadow-sm ${ring(own)}`}
          style={{ background: own ? value : "conic-gradient(#f87171, #facc15, #4ade80, #60a5fa, #c084fc, #f87171)" }}>
          <input type="color" value={own ? value : palette.accent} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
    </L>
  );
}

/** Button text plus where it goes: a block on this page or any web link. */
function ButtonFields({ label, url, color, fill, onPhoto, palette, anchors, onChange, title = "Button", placeholder = "Events, RSVP, Our story…", noColors }: { label: string; url: string; color: string; fill: string; onPhoto?: boolean; palette: Palette; anchors: { href: string; label: string }[]; onChange: (p: { buttonLabel?: string; buttonUrl?: string; buttonColor?: string; buttonFill?: string }) => void; title?: string; placeholder?: string; noColors?: boolean }) {
  const onPage = anchors.some((a) => a.href === url);
  const [custom, setCustom] = useState(!!url && !onPage);
  const bad = custom && !!url.trim() && !safeHref(url);
  return (
    <div className="space-y-1.5 rounded-xl bg-stone-50 p-2">
      <L label={`${title} (leave empty for none)`}><Input value={label} placeholder={placeholder} onChange={(e) => onChange({ buttonLabel: e.target.value })} /></L>
      {label.trim() && <>
        <L label={`${title} goes to`}>
          <select className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm" value={custom ? "__custom" : url}
            onChange={(e) => { if (e.target.value === "__custom") { setCustom(true); onChange({ buttonUrl: "" }); } else { setCustom(false); onChange({ buttonUrl: e.target.value }); } }}>
            <option value="">Choose…</option>
            {anchors.map((a) => <option key={a.href} value={a.href}>{a.label}</option>)}
            <option value="__custom">A web link…</option>
          </select>
        </L>
        {custom && <Input value={url} placeholder="https://…" onChange={(e) => onChange({ buttonUrl: e.target.value })} />}
        {bad && <p className="text-[11px] text-red-600">Paste the full link, starting with https://</p>}
        {noColors ? <p className="text-[11px] text-stone-500">Uses the same colors as the first button.</p> : <>
          <ButtonColor label="Button letters & border" auto={onPhoto && !fill.startsWith("#") ? "Automatic (white)" : "Automatic"} value={color} palette={palette} onPick={(c) => onChange({ buttonColor: c })} />
          <ButtonColor label="Button fill" auto="Automatic" clear value={fill} palette={palette} onPick={(c) => onChange({ buttonFill: c })} />
        </>}
      </>}
    </div>
  );
}

function SectionFields({ sec, patch, upload, anchors, palette }: { sec: SiteSection; patch: (p: Partial<SiteSection>) => void; upload: (f: File) => Promise<string | null>; anchors: { href: string; label: string }[]; palette: Palette }) {
  if (sec.type === "split") return <>
    <ImageDrop url={sec.imageUrl} upload={upload} onChange={(u) => patch({ imageUrl: u })} />
    <L label="Photo side"><Choice value={sec.side} options={[["left", "◧ Left"], ["right", "Right ◨"]]} onPick={(side) => patch({ side })} /></L>
    <L label="Small line above (optional)"><Input value={sec.eyebrow} placeholder="Welcome" onChange={(e) => patch({ eyebrow: e.target.value })} /></L>
    <L label="Title"><Input value={sec.title} placeholder="Bienvenidos a Bogotá!" onChange={(e) => patch({ title: e.target.value })} /></L>
    <L label="Text"><Textarea rows={5} value={sec.body} onChange={(e) => patch({ body: e.target.value })} /></L>
    <ButtonFields label={sec.buttonLabel} url={sec.buttonUrl} color={sec.buttonColor} fill={sec.buttonFill} onPhoto={buttonOnPhoto(sec)} palette={palette} anchors={anchors} onChange={patch} />
  </>;
  if (sec.type === "quote") return <>
    <L label="The sentence"><Textarea rows={4} value={sec.text} placeholder="Two souls, one adventure." onChange={(e) => patch({ text: e.target.value })} /></L>
    <L label="Who said it (optional)"><Input value={sec.author} placeholder="Rumi" onChange={(e) => patch({ author: e.target.value })} /></L>
  </>;
  if (sec.type === "photos") return <>
    <PhotoPicker images={sec.images} max={4} upload={upload} onChange={(images) => patch({ images })} />
    <L label="Shape"><Choice value={sec.shape} options={[["portrait", "Tall"], ["square", "Square"], ["landscape", "Wide"]]} onPick={(shape) => patch({ shape })} /></L>
    <L label="Width"><Choice value={sec.wide ? "edge" : "inside"} options={[["inside", "With margins"], ["edge", "Edge to edge"]]} onPick={(v) => patch({ wide: v === "edge" })} /></L>
  </>;
  if (sec.type === "cta") return <>
    <L label="Title"><Input value={sec.title} placeholder="Please RSVP by May 1" onChange={(e) => patch({ title: e.target.value })} /></L>
    <L label="Text (optional)"><Textarea rows={2} value={sec.text} onChange={(e) => patch({ text: e.target.value })} /></L>
    <L label="Color"><Choice value={sec.tone} options={[["accent", "Accent"], ["soft", "Soft"], ["dark", "Dark"]]} onPick={(tone) => patch({ tone })} /></L>
    <ButtonFields label={sec.buttonLabel} url={sec.buttonUrl} color={sec.buttonColor} fill={sec.buttonFill} onPhoto={buttonOnPhoto(sec)} palette={palette} anchors={anchors} onChange={patch} />
  </>;
  if (sec.type === "video") return <>
    <L label="Title (optional)"><Input value={sec.title} placeholder="Our engagement" onChange={(e) => patch({ title: e.target.value })} /></L>
    <L label="YouTube or Vimeo link"><Input value={sec.url} placeholder="https://youtu.be/…" onChange={(e) => patch({ url: e.target.value })} /></L>
    {sec.url.trim() && !videoEmbed(sec.url) && <p className="text-[11px] text-red-600">Paste the link of a YouTube or Vimeo video (the address from the browser or the Share button).</p>}
    <L label="Caption (optional)"><Input value={sec.caption} onChange={(e) => patch({ caption: e.target.value })} /></L>
  </>;
  if (sec.type === "cards") {
    const set = (k: number, v: Partial<CardsSection["items"][number]>) => patch({ items: sec.items.map((c, j) => (j === k ? { ...c, ...v } : c)) });
    return <>
      <L label="Title (optional)"><Input value={sec.title} placeholder="Things to do in Bogotá" onChange={(e) => patch({ title: e.target.value })} /></L>
      {sec.items.map((c, k) => (
        <div key={k} className="space-y-1.5 rounded-xl border border-stone-200 p-2">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-500">Card {k + 1}
            <button type="button" title="Remove card" className="px-1 text-stone-400 hover:text-red-600" onClick={() => patch({ items: sec.items.filter((_, j) => j !== k) })}>✕</button></div>
          <ImageDrop url={c.imageUrl} upload={upload} onChange={(u) => set(k, { imageUrl: u })} />
          <Input placeholder="Title" value={c.title} onChange={(e) => set(k, { title: e.target.value })} />
          <Textarea rows={2} placeholder="Text" value={c.text} onChange={(e) => set(k, { text: e.target.value })} />
          <ButtonFields label={c.buttonLabel} url={c.buttonUrl} color={c.buttonColor} fill={c.buttonFill} palette={palette} anchors={anchors} onChange={(p) => set(k, p)} />
        </div>
      ))}
      {sec.items.length < 6 && <button type="button" className="text-sm font-medium text-marigold-dark hover:underline" onClick={() => patch({ items: [...sec.items, { ...BLANK_CARD }] })}>+ Add a card</button>}
    </>;
  }
  if (sec.type === "story") {
    const set = (k: number, v: Partial<StorySection["items"][number]>) => patch({ items: sec.items.map((m, j) => (j === k ? { ...m, ...v } : m)) });
    const move = (k: number, d: number) => { const to = k + d; if (to < 0 || to >= sec.items.length) return; const a = [...sec.items]; [a[k], a[to]] = [a[to], a[k]]; patch({ items: a }); };
    return <>
      <L label="Title (optional)"><Input value={sec.title} onChange={(e) => patch({ title: e.target.value })} /></L>
      {sec.items.map((m, k) => (
        <div key={k} className="space-y-1.5 rounded-xl border border-stone-200 p-2">
          <div className="flex items-center gap-1 text-xs font-semibold text-stone-500"><span className="mr-auto">Moment {k + 1}</span>
            <button type="button" title="Move up" className="rounded px-1 hover:bg-stone-100" onClick={() => move(k, -1)}>↑</button>
            <button type="button" title="Move down" className="rounded px-1 hover:bg-stone-100" onClick={() => move(k, 1)}>↓</button>
            <button type="button" title="Remove" className="px-1 text-stone-400 hover:text-red-600" onClick={() => patch({ items: sec.items.filter((_, j) => j !== k) })}>✕</button></div>
          <Input placeholder="When (e.g. Summer 2019)" value={m.date} onChange={(e) => set(k, { date: e.target.value })} />
          <Input placeholder="What happened" value={m.title} onChange={(e) => set(k, { title: e.target.value })} />
          <Textarea rows={2} placeholder="Tell the story" value={m.text} onChange={(e) => set(k, { text: e.target.value })} />
          <ImageDrop url={m.imageUrl} upload={upload} onChange={(u) => set(k, { imageUrl: u })} />
        </div>
      ))}
      {sec.items.length < 20 && <button type="button" className="text-sm font-medium text-marigold-dark hover:underline" onClick={() => patch({ items: [...sec.items, { ...BLANK_MOMENT }] })}>+ Add a moment</button>}
    </>;
  }
  if (sec.type === "banner") return <>
    <div><span className="mb-1 block text-xs font-medium text-stone-500">Photo</span>
      <ImageDrop url={sec.imageUrl} upload={upload} onChange={(u) => patch({ imageUrl: u })} />
      <p className="mt-1.5 text-xs text-stone-500">Best: 2400 × 1100 px, wide. It fills the full width; keep any words in the picture away from the edges.</p>
    </div>
    {sec.imageUrl && <div><span className="mb-1 block text-xs font-medium text-stone-500">Photo for phones (optional)</span>
      <ImageDrop url={sec.mobileImageUrl} upload={upload} tall onChange={(u) => patch({ mobileImageUrl: u })} />
      <p className="mt-1.5 text-xs text-stone-500">Best: 1080 × 1350 px, upright. Shown instead on phones; without it, phones get the photo above.</p>
    </div>}
    <L label="Height"><Choice value={sec.height} options={[["short", "Short"], ["tall", "Tall"], ["full", "Full screen"]]} onPick={(height) => patch({ height })} /></L>
    <L label="Words on the photo"><Choice value={sec.align} options={[["center", "Middle"], ["bottom", "Bottom"]]} onPick={(align) => patch({ align })} /></L>
    <L label="Big text (optional)"><Textarea rows={2} value={sec.title} placeholder="We're getting married" onChange={(e) => patch({ title: e.target.value })} /></L>
    <L label="Small line above (optional)"><Input value={sec.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} /></L>
    {sec.imageUrl && (sec.title || sec.subtitle || sec.buttonLabel || sec.button2Label) && (
      <label className="block text-xs text-stone-500">Photo darkness · {sec.shade}%
        <input type="range" min={0} max={80} value={sec.shade} onChange={(e) => patch({ shade: Number(e.target.value) })} className="mt-1 w-full accent-[#f29e38]" />
      </label>
    )}
    <ButtonFields label={sec.buttonLabel} url={sec.buttonUrl} color={sec.buttonColor} fill={sec.buttonFill} onPhoto={buttonOnPhoto(sec)} palette={palette} anchors={anchors} onChange={patch} />
    <ButtonFields title="Second button" placeholder="Registry, Honeymoon fund…" noColors label={sec.button2Label} url={sec.button2Url} color={sec.buttonColor} fill={sec.buttonFill} palette={palette} anchors={anchors}
      onChange={(p) => patch({ ...(p.buttonLabel !== undefined && { button2Label: p.buttonLabel }), ...(p.buttonUrl !== undefined && { button2Url: p.buttonUrl }) })} />
  </>;
  return <>
    {"title" in sec && <L label={sec.type === "hero" ? "Names" : "Title"}><Input value={sec.title} placeholder={sec.type === "hero" ? "Ana & Leo" : ""} onChange={(e) => patch({ title: e.target.value })} /></L>}
    {sec.type === "hero" && <>
      <L label="Line above the names"><Input value={sec.subtitle} placeholder="We're getting married" onChange={(e) => patch({ subtitle: e.target.value })} /></L>
      <p className="text-xs text-stone-500">Change the cover photo in the Design tab.</p>
    </>}
    {sec.type === "text" && <L label="Text"><Textarea rows={6} value={sec.body} onChange={(e) => patch({ body: e.target.value })} /></L>}
    {(sec.type === "rsvp" || sec.type === "gifts" || sec.type === "travel") && <L label={sec.type === "travel" ? "Intro" : "Text"}><Textarea rows={3} value={sec.text} onChange={(e) => patch({ text: e.target.value })} /></L>}
    {sec.type === "schedule" && <p className="text-xs text-stone-500">Shows each part of your event (ceremony, reception…) from Settings, with time, venue and directions.</p>}
    {sec.type === "countdown" && <p className="text-xs text-stone-500">A live countdown to your first event.</p>}
    {sec.type === "gifts" && <Pairs items={sec.links} a="label" b="url" pa="Zola, Amazon…" pb="https://…" onChange={(links) => patch({ links })} />}
    {sec.type === "travel" && <TravelFields sec={sec} patch={patch} />}
    {sec.type === "faq" && <Pairs items={sec.items} a="q" b="a" pa="Question" pb="Answer" multiline onChange={(items) => patch({ items })} />}
    {sec.type === "gallery" && (
      <div>
        <div className="grid grid-cols-3 gap-2">
          {sec.images.map((u, k) => (
            <div key={u + k} className="group relative aspect-square overflow-hidden rounded-lg">
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button type="button" className="absolute right-1 top-1 rounded-full bg-white/90 px-1.5 text-xs opacity-0 shadow transition group-hover:opacity-100" onClick={() => patch({ images: sec.images.filter((_, j) => j !== k) })}>✕</button>
            </div>
          ))}
          <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-stone-300 text-2xl text-stone-400 hover:border-marigold hover:text-marigold-dark">
            +
            <input type="file" accept="image/*" multiple className="sr-only" onChange={async (e) => {
              const urls: string[] = [];
              for (const f of Array.from(e.target.files ?? [])) { const u = await upload(f); if (u) urls.push(u); }
              patch({ images: [...sec.images, ...urls] });
            }} />
          </label>
        </div>
      </div>
    )}
  </>;
}

type TravelSection = Extract<SiteSection, { type: "travel" }>;
function TravelFields({ sec, patch }: { sec: TravelSection; patch: (p: Partial<TravelSection>) => void }) {
  const set = (k: number, v: Partial<TravelSection["hotels"][number]>) => patch({ hotels: sec.hotels.map((h, j) => (j === k ? { ...h, ...v } : h)) });
  const bad = (u: string) => !!u.trim() && !/^https?:\/\/\S+$/i.test(u.trim());
  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-stone-400">Hotels</div>
      {sec.hotels.map((h, k) => (
        <div key={k} className="space-y-1.5 rounded-xl bg-stone-50 p-2">
          <div className="flex gap-1.5">
            <Input placeholder="Hotel name" value={h.name} onChange={(e) => set(k, { name: e.target.value })} />
            <button type="button" title="Remove hotel" className="px-1 text-stone-400 hover:text-red-600" onClick={() => patch({ hotels: sec.hotels.filter((_, j) => j !== k) })}>✕</button>
          </div>
          <Input placeholder="Address" value={h.address} onChange={(e) => set(k, { address: e.target.value })} />
          <Input placeholder="Booking link — https://…" value={h.url} onChange={(e) => set(k, { url: e.target.value })} />
          {bad(h.url) && <p className="text-[11px] text-red-600">Paste the full link, starting with https://</p>}
          <div className="grid grid-cols-2 gap-1.5">
            <Input placeholder="Group code" value={h.code} onChange={(e) => set(k, { code: e.target.value })} />
            <Input placeholder="Book by (e.g. May 1)" value={h.deadline} onChange={(e) => set(k, { deadline: e.target.value })} />
          </div>
          <Textarea rows={2} placeholder="Note (rate, shuttle, breakfast…)" value={h.note} onChange={(e) => set(k, { note: e.target.value })} />
        </div>
      ))}
      <button type="button" className="text-sm font-medium text-marigold-dark hover:underline" onClick={() => patch({ hotels: [...sec.hotels, { ...BLANK_HOTEL }] })}>+ Add a hotel</button>
      <L label="Getting there"><Textarea rows={3} placeholder="Nearest airport, transfers, parking…" value={sec.gettingThere} onChange={(e) => patch({ gettingThere: e.target.value })} /></L>
    </div>
  );
}

function Pairs<K extends string, T extends Record<K, string>>({ items, a, b, pa, pb, multiline, onChange }: { items: T[]; a: K; b: K; pa: string; pb: string; multiline?: boolean; onChange: (v: T[]) => void }) {
  const set = (k: number, v: Partial<T>) => onChange(items.map((x, j) => (j === k ? { ...x, ...v } : x)));
  return (
    <div className="space-y-2">
      {items.map((it, k) => (
        <div key={k} className="space-y-1.5 rounded-xl bg-stone-50 p-2">
          <div className="flex gap-1.5"><Input placeholder={pa} value={it[a]} onChange={(e) => set(k, { [a]: e.target.value } as Partial<T>)} />
            <button type="button" className="px-1 text-stone-400 hover:text-red-600" onClick={() => onChange(items.filter((_, j) => j !== k))}>✕</button></div>
          {multiline ? <Textarea rows={2} placeholder={pb} value={it[b]} onChange={(e) => set(k, { [b]: e.target.value } as Partial<T>)} />
            : <Input placeholder={pb} value={it[b]} onChange={(e) => set(k, { [b]: e.target.value } as Partial<T>)} />}
        </div>
      ))}
      <button type="button" className="text-sm font-medium text-marigold-dark hover:underline" onClick={() => onChange([...items, { [a]: "", [b]: "" } as T])}>+ Add</button>
    </div>
  );
}
