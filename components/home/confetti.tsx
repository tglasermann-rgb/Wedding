"use client";

const COLORS = ["#f29e38", "#2e1f3a", "#f4d6cf", "#6b7f5a", "#c97416"];

/** A one-shot burst. Re-mount it (change its key) to fire again. */
export function Confetti({ count = 28 }: { count?: number }) {
  const pieces = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
    const dist = 90 + ((i * 37) % 80);
    return {
      x: `${Math.cos(angle) * dist}px`,
      y: `${Math.sin(angle) * dist - 40}px`,
      r: `${(i * 67) % 540 - 270}deg`,
      bg: COLORS[i % COLORS.length],
      delay: `${(i % 5) * 20}ms`,
      round: i % 4 === 0,
    };
  });
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-visible">
      {pieces.map((p, i) => (
        <span key={i} className="confetti" style={{ "--x": p.x, "--y": p.y, "--r": p.r, background: p.bg, animationDelay: p.delay, borderRadius: p.round ? 999 : 2 } as React.CSSProperties} />
      ))}
    </span>
  );
}
