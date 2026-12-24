"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { cardVars, envelopeLayout, envelopePaper, envelopeWords, linerBackground, sealWax, type EffectId, type ResolvedInvitation } from "@/lib/invitation";
import { SEAL_PATHS, stampSvg, svgDataUri } from "@/lib/invitation-art";
import "./invite.css";

export interface InviteData {
  guestName: string | null;
  hosts: string;
  title: string;
  dateText: string;
  timeText: string;
  venue: string;
  address: string;
  mapUrl: string | null;
  photoUrl: string | null;
  rsvpUrl: string | null;
  siteUrl: string | null;
  googleCalUrl: string | null;
  icsUrl: string | null;
  replyBy: string | null;
}

type Phase = "closed" | "opening" | "open";

/** The whole guest experience: sealed envelope → tap → seal breaks, flap opens, card rises, envelope drops away → the whole card grows into the full invitation. */
export function Invitation({ data, inv, embed = false, startOpen = false }: { data: InviteData; inv: ResolvedInvitation; embed?: boolean; startOpen?: boolean }) {
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "closed");
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The card in the envelope is the real invitation, scaled down; once the envelope drops away it grows into place.
  const peekRef = useRef<HTMLSpanElement>(null);
  const peekCardRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const from = useRef<DOMRect | null>(null);
  const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
  const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useLayoutEffect(() => {
    const card = cardRef.current, rect = from.current;
    from.current = null;
    if (phase !== "open" || !card || !rect || !rect.width || reduceMotion() || typeof card.animate !== "function") return;
    const to = card.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const scale = rect.width / to.width;
    // Marks the card as animated here, so the CSS fade-in doesn't also play (kept after it ends).
    card.dataset.flip = "";
    card.animate([
      { transformOrigin: "0 0", transform: `translate(${rect.left - to.left}px, ${rect.top - to.top}px) scale(${scale})` },
      { transformOrigin: "0 0", transform: "none" },
    ], { duration: 1200, easing: "cubic-bezier(.45, .05, .2, 1)" });
  }, [phase]);

  // Scale the real card down to the width of the card slot inside the envelope.
  useLayoutEffect(() => {
    const peek = peekRef.current, inner = peekCardRef.current;
    if (!peek || !inner || typeof ResizeObserver === "undefined") return;
    const fit = () => { if (inner.offsetWidth) peek.style.setProperty("--peek-scale", String(peek.clientWidth / inner.offsetWidth)); };
    const ro = new ResizeObserver(fit);
    ro.observe(peek); ro.observe(inner);
    fit();
    return () => ro.disconnect();
  }, [phase]);

  const env = envelopePaper(inv);
  const vars = {
    ...cardVars(inv),
    "--env-paper": env.paper,
    "--env-shade": env.shade,
    "--env-ink": env.ink,
    "--wax": sealWax(inv),
    ...(inv.backdrop === "photo" && data.photoUrl ? { "--backdrop-photo": `url("${data.photoUrl.replace(/"/g, "%22")}")` } : {}),
  } as CSSProperties;
  const liner = linerBackground(inv.liner, inv.accentColor, env.paper, { photoUrl: data.photoUrl, initials: inv.initials });
  const stamp = stampSvg(inv.stamp, inv.accentColor);

  function open() {
    if (phase !== "closed") return;
    setPhase("opening");
    if (audio.current && inv.musicUrl) {
      audio.current.volume = 0.7;
      audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    const reduce = reduceMotion();
    timer.current = setTimeout(() => {
      const peek = peekCardRef.current;
      from.current = peek ? peek.getBoundingClientRect() : null;
      const img = inv.cardImageUrl ? peek?.querySelector("img") : null;
      if (img?.naturalWidth) setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
      setPhase("open");
    }, reduce ? 300 : 3300);
  }
  function replay() {
    clearTimeout(timer.current);
    setPhase("closed");
  }
  function toggleMusic() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {});
    else { a.pause(); setPlaying(false); }
  }

  return (
    <div className="inv-root" data-phase={phase} data-embed={embed || undefined} data-backdrop={inv.backdrop} style={vars}>
      {inv.musicUrl && <audio ref={audio} src={inv.musicUrl} loop preload="auto" />}

      <div className="inv-stage">
        {data.guestName && <p className="inv-to">An invitation for you</p>}
        <div role="button" tabIndex={phase === "closed" ? 0 : -1} className="inv-env" onClick={open} aria-label="Open your invitation"
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}>
          <span className="inv-env-back"><span className="inv-env-liner" style={{ background: liner }} /></span>
          <span className="inv-peek" ref={peekRef} aria-hidden>
            <span className="inv-peek-card" ref={peekCardRef}><Card data={data} inv={inv} /></span>
          </span>
          <span className="inv-pocket">
            <EnvelopeName words={envelopeWords(inv.envelopeText, data.guestName)} />
            {stamp && <span className="inv-stamp" style={{ backgroundImage: `url("${svgDataUri(stamp)}")` }} />}
          </span>
          <svg className="inv-flap-shade" viewBox="0 0 100 62" preserveAspectRatio="none" aria-hidden>
            <defs><filter id="inv-shade-blur" x="-10%" y="-10%" width="120%" height="130%"><feGaussianBlur stdDeviation="1.2" /></filter></defs>
            <path d="M0 1 L100 1 L52 59.5 Q50 61.5 48 59.5 Z" filter="url(#inv-shade-blur)" />
          </svg>
          <span className="inv-flap"><i className="inv-flap-face" /><i className="inv-flap-liner" style={{ background: liner }} /></span>
          <span className="inv-seal"><SealMark inv={inv} /></span>
        </div>
        <p className="inv-hint">Tap to open</p>
      </div>

      {phase === "open" && (
        <div className="inv-open">
          <Card data={data} inv={inv} cardRef={cardRef} imgSize={imgSize} />
          <Actions data={data} onReplay={replay} />
          {inv.effect !== "none" && <Effect kind={inv.effect} color={inv.accentColor} />}
        </div>
      )}

      {inv.musicUrl && phase !== "closed" && (
        <button type="button" className="inv-music" data-playing={playing || undefined} onClick={toggleMusic} aria-label={playing ? "Pause music" : "Play music"} title={inv.musicTitle || "Music"}>
          {playing ? <span className="inv-bars"><i /><i /><i /></span> : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>}
        </button>
      )}
    </div>
  );
}

function Card({ data, inv, cardRef, imgSize }: { data: InviteData; inv: ResolvedInvitation; cardRef?: React.Ref<HTMLElement>; imgSize?: { w: number; h: number } | null }) {
  if (inv.cardImageUrl) {
    return (
      <article className="inv-card" data-d="custom" ref={cardRef}>
        { }
        <img src={inv.cardImageUrl} alt={`Invitation from ${data.hosts}`} className="inv-custom-img" width={imgSize?.w} height={imgSize?.h} />
      </article>
    );
  }
  const d = inv.design;
  const photo = inv.showPhoto && data.photoUrl ? data.photoUrl : null;
  return (
    <article className="inv-card" data-d={d} data-shape={inv.shape} data-texture={inv.texture} ref={cardRef}>
      {inv.texture !== "smooth" && <i className="inv-tex" aria-hidden />}
      {d === "photo" && photo && (
        <>
          { }
          <img src={photo} alt="" className="inv-photo-bg" />
          <span className="inv-shade" />
        </>
      )}
      {d === "botanical" && <><Sprig className="orn orn-top" /><Sprig className="orn orn-bottom" /></>}
      {d === "deco" && ["c1", "c2", "c3", "c4"].map((c) => <Fan key={c} className={`orn ${c}`} />)}
      {d === "celestial" && <Moon className="orn-moon" />}

      {photo && d !== "photo" && d !== "celestial" && d !== "deco" && (
         
        <img src={photo} alt="" className="inv-photo" />
      )}
      {inv.intro && <p className="inv-intro">{inv.intro}</p>}
      <h1 className="inv-hosts">{data.hosts}</h1>
      {d === "romance" && <Flourish className="orn-flourish" />}
      {inv.line && <p className="inv-line">{inv.line}</p>}
      <div className="inv-orn" aria-hidden><span>◆</span></div>
      {data.dateText && <p className="inv-date">{data.dateText}</p>}
      {data.timeText && <p className="inv-time">{data.timeText}</p>}
      {data.venue && <p className="inv-venue">{data.venue}</p>}
      {data.address && <p className="inv-address">{data.address}</p>}
      {data.replyBy && <p className="inv-reply">Kindly reply by {data.replyBy}</p>}
    </article>
  );
}

function Actions({ data, onReplay }: { data: InviteData; onReplay: () => void }) {
  return (
    <div className="inv-actions">
      {data.rsvpUrl && <a className="inv-btn" href={data.rsvpUrl}>RSVP</a>}
      <div className="inv-links">
        {data.googleCalUrl && <a href={data.googleCalUrl} target="_blank" rel="noopener noreferrer">Google Calendar</a>}
        {data.icsUrl && <a href={data.icsUrl}>Apple / Outlook</a>}
        {data.mapUrl && <a href={data.mapUrl} target="_blank" rel="noopener noreferrer">Directions</a>}
        {data.siteUrl && <a href={data.siteUrl}>Our website</a>}
      </div>
      <button type="button" className="inv-replay" onClick={onReplay}>Open the envelope again</button>
    </div>
  );
}

/** What is pressed into the wax: the couple's logo (embossed), their initials, or a motif. */
function SealMark({ inv }: { inv: ResolvedInvitation }) {
  if (inv.sealMark === "logo" && inv.sealImageUrl) {
    const url = `url("${inv.sealImageUrl.replace(/"/g, "%22")}")`;
    return <i className="inv-seal-logo" style={{ maskImage: url, WebkitMaskImage: url }} />;
  }
  if (inv.sealMark === "heart" || inv.sealMark === "floral" || inv.sealMark === "star") {
    return (
      <svg className="inv-seal-shape" viewBox="0 0 100 100" aria-hidden>
        <path d={SEAL_PATHS[inv.sealMark]} />
      </svg>
    );
  }
  return <span>{inv.initials}</span>;
}

const EFFECT_COUNT: Record<Exclude<EffectId, "none">, number> = { petals: 22, confetti: 46, gold: 34, hearts: 20, stars: 36, bubbles: 22, butterflies: 12 };

/** Something lovely falling (or floating) once the card is out. */
function Effect({ kind, color }: { kind: Exclude<EffectId, "none">; color: string }) {
  const bits = useMemo(() => {
    const palette =
      kind === "confetti" ? [color, "#e8b44c", "#e58ea0", "#7fb8d8", "#9ccf8a", "#ffffff"]
      : kind === "gold" ? ["#c99a3c", "#f3dc96", "#b5873a", "#e9cf86"]
      : kind === "petals" ? ["#f2c9c2", color, "#f6e7c8"]
      : kind === "butterflies" ? [color, "#e9a6b8", "#9bc3e0", "#f3d27a"]
      : [color, "#ffffff"];
    return Array.from({ length: EFFECT_COUNT[kind] }, (_, i) => ({
      left: `${(i * 37) % 100}%`,
      top: `${(i * 61) % 100}%`,
      delay: `${(i % 9) * 0.33}s`,
      dur: `${(kind === "bubbles" || kind === "butterflies" ? 7 : 5) + (i % 5)}s`,
      dx: `${((i * 53) % 120) - 60}px`,
      rot: `${360 + ((i * 97) % 360)}deg`,
      c: palette[i % palette.length],
      scale: 0.6 + (i % 4) * 0.18,
    }));
  }, [kind, color]);
  return (
    <div className="inv-fx" data-fx={kind} aria-hidden>
      {bits.map((b, i) => (
        <i
          key={i}
          style={{ left: b.left, top: kind === "stars" ? b.top : undefined, animationDelay: b.delay, animationDuration: b.dur, scale: String(b.scale), "--dx": b.dx, "--rot": b.rot, "--c": b.c } as CSSProperties}
        >
          {kind === "hearts" ? "♥" : kind === "butterflies" ? <Butterfly /> : null}
        </i>
      ))}
    </div>
  );
}

function Butterfly() {
  return (
    <svg viewBox="0 0 40 32" width="38" height="30" aria-hidden>
      <g className="wing-l"><path d="M20 16C14 2 2 2 3 10s9 8 17 6zM20 17c-7 0-14 3-12 9s9 1 12-9z" fill="currentColor" /></g>
      <g className="wing-r"><path d="M20 16c6-14 18-14 17-6s-9 8-17 6zM20 17c7 0 14 3 12 9s-9 1-12-9z" fill="currentColor" /></g>
      <path d="M20 9v16" stroke="#3a2a1a" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Ornaments (original line art) ---------- */
function Sprig({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 220 60" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
      <path d="M10 40 C60 20 160 20 210 40" />
      {[30, 55, 80, 140, 165, 190].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i < 3 ? 30 - i * 2 : 26 + (i - 3) * 2}) rotate(${i < 3 ? -25 : 25})`}>
          <path d="M0 0 C6 -10 16 -10 20 -2 C12 2 4 4 0 0Z" fill="currentColor" fillOpacity=".25" />
          <path d="M0 0 C-4 10 -14 12 -20 6 C-12 0 -4 -2 0 0Z" fill="currentColor" fillOpacity=".18" />
        </g>
      ))}
      <circle cx="110" cy="25" r="5" fill="currentColor" fillOpacity=".5" />
      <circle cx="102" cy="22" r="3" fill="currentColor" fillOpacity=".35" />
      <circle cx="118" cy="22" r="3" fill="currentColor" fillOpacity=".35" />
    </svg>
  );
}
function Fan({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
      <path d="M2 2h60M2 2v60" strokeWidth="2" />
      <path d="M2 2 L54 14 M2 2 L44 30 M2 2 L30 44 M2 2 L14 54" />
      <path d="M54 14 A52 52 0 0 1 14 54" />
      <path d="M36 9 A36 36 0 0 1 9 36" />
      <circle cx="2" cy="2" r="4" fill="currentColor" />
    </svg>
  );
}
function Moon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 54 54" aria-hidden>
      <path d="M38 6a22 22 0 1 0 10 30A18 18 0 1 1 38 6z" fill="var(--card-accent)" />
      <circle cx="44" cy="12" r="1.6" fill="var(--card-accent)" />
      <circle cx="50" cy="22" r="1" fill="var(--card-accent)" />
    </svg>
  );
}
function Flourish({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 24" fill="none" stroke="var(--card-accent)" strokeWidth="1.3" aria-hidden>
      <path d="M4 12c20 0 30-10 44-6s8 14-4 12-6-14 10-12 24 6 32 6M176 12c-20 0-30-10-44-6s-8 14 4 12 6-14-10-12-24 6-32 6" />
      <path d="M90 6l4 6-4 6-4-6z" fill="var(--card-accent)" />
    </svg>
  );
}

/** The name below the seal: one or two centered lines, sized to fit (see envelopeLayout). */
function EnvelopeName({ words }: { words: string }) {
  const { lines, scale } = envelopeLayout(words);
  return (
    <span className="inv-name" style={{ "--name-scale": scale } as CSSProperties}>
      {lines.map((l, i) => <span key={i}>{l}</span>)}
    </span>
  );
}
