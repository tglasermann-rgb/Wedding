"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cardVars, ENVELOPES, envelopeWords, linerBackground, SEALS, type ResolvedInvitation } from "@/lib/invitation";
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

/** The whole guest experience: sealed envelope → tap → seal breaks, flap opens, card rises → full invitation. */
export function Invitation({ data, inv, embed = false, startOpen = false }: { data: InviteData; inv: ResolvedInvitation; embed?: boolean; startOpen?: boolean }) {
  const [phase, setPhase] = useState<Phase>(startOpen ? "open" : "closed");
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const env = ENVELOPES[inv.envelope];
  const vars = {
    ...cardVars(inv),
    "--env-paper": env.paper,
    "--env-shade": env.shade,
    "--env-ink": env.ink,
    "--wax": SEALS[inv.seal].wax,
  } as React.CSSProperties;
  const liner = linerBackground(inv.liner, inv.accentColor, env.paper);

  function open() {
    if (phase !== "closed") return;
    setPhase("opening");
    if (audio.current && inv.musicUrl) {
      audio.current.volume = 0.7;
      audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(() => setPhase("open"), reduce ? 300 : 2500);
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
    <div className="inv-root" data-phase={phase} data-embed={embed || undefined} style={vars}>
      {inv.musicUrl && <audio ref={audio} src={inv.musicUrl} loop preload="auto" />}

      <div className="inv-stage">
        {data.guestName && <p className="inv-to">An invitation for you</p>}
        <button type="button" className="inv-env" onClick={open} aria-label="Open your invitation">
          <span className="inv-env-back"><span className="inv-env-liner" style={{ background: liner }} /></span>
          <span className="inv-peek">
            <small>{inv.intro || "You're invited"}</small>
            <b>{data.hosts}</b>
          </span>
          <span className="inv-pocket"><span className="inv-name">{envelopeWords(inv.envelopeText, data.guestName)}</span></span>
          <span className="inv-flap"><i className="inv-flap-face" /><i className="inv-flap-liner" style={{ background: liner }} /></span>
          <span className="inv-seal"><span>{inv.initials}</span></span>
        </button>
        <p className="inv-hint">Tap to open</p>
      </div>

      {phase === "open" && (
        <div className="inv-open">
          <Card data={data} inv={inv} />
          <Actions data={data} onReplay={replay} />
          <Petals color={inv.accentColor} />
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

function Card({ data, inv }: { data: InviteData; inv: ResolvedInvitation }) {
  if (inv.cardImageUrl) {
    return (
      <article className="inv-card" data-d="custom">
        { }
        <img src={inv.cardImageUrl} alt={`Invitation from ${data.hosts}`} className="inv-custom-img" />
      </article>
    );
  }
  const d = inv.design;
  const photo = inv.showPhoto && data.photoUrl ? data.photoUrl : null;
  return (
    <article className="inv-card" data-d={d}>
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

function Petals({ color }: { color: string }) {
  const petals = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      left: `${(i * 37) % 100}%`,
      delay: `${(i % 7) * 0.35}s`,
      dur: `${6 + (i % 5)}s`,
      dx: `${((i * 53) % 120) - 60}px`,
      rot: `${360 + ((i * 97) % 360)}deg`,
      petal: i % 3 === 0 ? "#f2c9c2" : i % 3 === 1 ? color : "#f6e7c8",
      scale: 0.7 + (i % 4) * 0.15,
    })),
    [color],
  );
  return (
    <div className="inv-petals" aria-hidden>
      {petals.map((p, i) => (
        <i key={i} style={{ left: p.left, animationDelay: p.delay, animationDuration: p.dur, scale: String(p.scale), "--dx": p.dx, "--rot": p.rot, "--petal": p.petal } as React.CSSProperties} />
      ))}
    </div>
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
