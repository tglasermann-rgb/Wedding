import type { RingoMood } from "@/lib/ringo";

/**
 * Ringo: a gold ring with a little diamond, and a face on its band.
 * Moods change the eyes and mouth; the eyes blink on their own (see ringo.css).
 */
export function RingoFace({ mood = "hello", size = 56, className = "" }: { mood?: RingoMood; size?: number; className?: string }) {
  const happyEyes = mood === "party";
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`ringo ${className}`} aria-hidden>
      <defs>
        <linearGradient id="ringo-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd98a" />
          <stop offset=".5" stopColor="#f29e38" />
          <stop offset="1" stopColor="#c97416" />
        </linearGradient>
        <linearGradient id="ringo-gem" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#bfe3f2" />
        </linearGradient>
      </defs>
      {/* the diamond */}
      <g className="ringo-gem">
        <path d="M24 12 L28 6 H36 L40 12 L32 21 Z" fill="url(#ringo-gem)" stroke="#8fb9cc" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M24 12 H40 M28 6 L30 12 L32 21 M36 6 L34 12 L32 21" fill="none" stroke="#8fb9cc" strokeWidth=".8" />
      </g>
      {/* the band */}
      <circle cx="32" cy="40" r="18" fill="none" stroke="url(#ringo-gold)" strokeWidth="9" />
      <path d="M19 33 A15 15 0 0 1 27 25" fill="none" stroke="#fff3d6" strokeWidth="2" strokeLinecap="round" opacity=".8" />
      {/* the face, on the front of the band */}
      <g transform="translate(32 54)">
        {happyEyes ? (
          <>
            <path d="M-8 -1 q2 -3 4 0" fill="none" stroke="#2e1f3a" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M4 -1 q2 -3 4 0" fill="none" stroke="#2e1f3a" strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : (
          <g className="ringo-eyes">
            <ellipse cx={mood === "thinking" ? -5 : -6} cy={mood === "thinking" ? -2 : -1} rx="1.6" ry="2" fill="#2e1f3a" />
            <ellipse cx={mood === "thinking" ? 7 : 6} cy={mood === "thinking" ? -2 : -1} rx="1.6" ry="2" fill="#2e1f3a" />
          </g>
        )}
        {mood === "thinking"
          ? <path d="M-2 3 h4" stroke="#2e1f3a" strokeWidth="1.4" strokeLinecap="round" />
          : <path d={mood === "hello" ? "M-3 2 q3 3 6 0" : "M-4 1.5 q4 4.5 8 0"} fill={mood === "hello" ? "none" : "#2e1f3a"} stroke="#2e1f3a" strokeWidth="1.4" strokeLinecap="round" />}
        <circle cx="-10" cy="2" r="1.8" fill="#f4a3a8" opacity=".55" />
        <circle cx="10" cy="2" r="1.8" fill="#f4a3a8" opacity=".55" />
      </g>
      {mood === "party" && (
        <g className="ringo-sparkles" fill="#f29e38">
          <path d="M8 14 l1.5 3 3 1.5 -3 1.5 -1.5 3 -1.5 -3 -3 -1.5 3 -1.5z" />
          <path d="M55 20 l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1z" />
          <path d="M52 6 l1 2 2 1 -2 1 -1 2 -1 -2 -2 -1 2 -1z" />
        </g>
      )}
    </svg>
  );
}
