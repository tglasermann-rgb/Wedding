"use client";

import { useEffect, useRef, useState } from "react";

type CamState = "idle" | "starting" | "on" | "denied" | "unsupported";

/** Camera QR scanner: calls onCode with each new decoded value (debounced per value). */
export function Scanner({ onCode, paused }: { onCode: (value: string) => void; paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const last = useRef<{ v: string; t: number }>({ v: "", t: 0 });
  const pausedRef = useRef(paused);
  const onCodeRef = useRef(onCode);
  const [state, setState] = useState<CamState>("idle");
  const decoder = useRef<typeof import("jsqr").default | null>(null);

  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { onCodeRef.current = onCode; }, [onCode]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) { setState("unsupported"); return; }
    setState("starting");
    try {
      decoder.current ??= (await import("jsqr")).default;
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
      setState("on");
    } catch {
      setState("denied");
    }
  }

  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setState("idle");
  }

  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  useEffect(() => {
    if (state !== "on") return;
    let raf = 0, lastScan = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const v = video.current, c = canvas.current;
      const jsQR = decoder.current;
      if (!jsQR || !v || !c || pausedRef.current || now - lastScan < 200 || v.readyState < 2) return;
      lastScan = now;
      const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w);
      if (!w || !h) return;
      c.width = w; c.height = h;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, w, h);
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
      if (code?.data) {
        const t = Date.now();
        if (code.data === last.current.v && t - last.current.t < 4000) return;
        last.current = { v: code.data, t };
        onCodeRef.current(code.data);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-3xl bg-aubergine text-linen sm:aspect-[4/3]">
      <video ref={video} playsInline muted className={`absolute inset-0 h-full w-full object-cover ${state === "on" ? "" : "hidden"}`} />
      <canvas ref={canvas} className="hidden" />
      {state === "on" ? (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-marigold/90 shadow-[0_0_0_999px_rgba(46,31,58,.45)]" />
          <div aria-hidden className="scan-line pointer-events-none absolute inset-x-[18%] top-[18%] h-0.5 bg-marigold" />
          <p className="absolute inset-x-0 bottom-4 text-center text-sm font-medium">{paused ? "Got it ✓" : "Point at the guest’s QR code"}</p>
          <button onClick={stop} className="absolute right-3 top-3 rounded-full bg-black/40 px-3 py-1.5 text-xs font-semibold backdrop-blur">Stop camera</button>
        </>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <svg viewBox="0 0 24 24" className="size-14 text-marigold" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8h3v3H7zM14 8h3v3h-3zM7 14h3v3H7zM14 14h3v3h-3z" />
          </svg>
          {state === "denied" ? (
            <p className="max-w-xs text-sm text-linen/80">We couldn’t open the camera. Allow camera access in your browser settings, or search guests by name below.</p>
          ) : state === "unsupported" ? (
            <p className="max-w-xs text-sm text-linen/80">This browser can’t use the camera. Search guests by name below.</p>
          ) : (
            <p className="max-w-xs text-sm text-linen/80">Scan the QR code on each guest’s invitation to check them in instantly.</p>
          )}
          <button onClick={start} disabled={state === "starting"} className="rounded-full bg-marigold px-6 py-3 font-semibold text-aubergine transition active:scale-95 disabled:opacity-60">
            {state === "starting" ? "Opening camera…" : state === "denied" ? "Try again" : "Start scanning"}
          </button>
        </div>
      )}
    </div>
  );
}
