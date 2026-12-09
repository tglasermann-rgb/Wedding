"use client";
import { useEffect } from "react";

/** Errors that just mean this tab is running an older version of the app than the server. */
const STALE = /Failed to find Server Action|older or newer deployment|ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i;

/**
 * Shown instead of Next's bare "Application error" screen. If the tab is simply out of date
 * (we shipped a new version while it was open) it reloads once by itself; otherwise it offers
 * to try again and shows the error code to send to support.
 */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    if (!STALE.test(`${error.name} ${error.message}`)) return;
    try {
      const key = "celebrate:stale-reload";
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last < 60_000) return; // already tried — don't loop
      sessionStorage.setItem(key, String(Date.now()));
    } catch { /* storage blocked: reload anyway */ }
    window.location.reload();
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-4xl">🙈</p>
      <h1 className="mt-4 text-xl font-semibold text-stone-900">Something went wrong loading this page</h1>
      <p className="mt-2 text-sm text-stone-600">
        Your changes that were already saved are safe. This can happen right after Celebrate is updated — reloading usually fixes it.
      </p>
      <div className="mt-6 flex gap-3">
        <button onClick={() => window.location.reload()} className="rounded-full bg-stone-900 px-5 py-2 text-sm font-medium text-white">Reload page</button>
        <button onClick={reset} className="rounded-full border border-stone-300 px-5 py-2 text-sm font-medium">Try again</button>
      </div>
      {error.digest && <p className="mt-6 text-xs text-stone-400">Error code: {error.digest}</p>}
    </div>
  );
}
