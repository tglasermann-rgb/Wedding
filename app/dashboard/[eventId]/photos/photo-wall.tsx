"use client";

import { useEffect, useState, useTransition } from "react";
import type { PhotoRow } from "@/lib/types";
import { Icon } from "@/components/icons";
import { deletePhoto, setPhotoHidden } from "./actions";

type Photo = PhotoRow & { url: string };

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Masonry wall of guest photos with a lightbox, hide/unhide and delete. */
export function PhotoWall({ eventId, photos: initial, canEdit }: { eventId: string; photos: Photo[]; canEdit: boolean }) {
  const [photos, setPhotos] = useState(initial);
  const [open, setOpen] = useState<number | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => setPhotos(initial), [initial]);

  const list = photos.filter((p) => showHidden || !p.hidden);
  const current = open !== null ? list[open] : null;
  const hiddenCount = photos.filter((p) => p.hidden).length;

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : Math.min(list.length - 1, i + 1)));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : Math.max(0, i - 1)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, list.length]);

  function toggleHidden(p: Photo) {
    setError(null);
    setPhotos((xs) => xs.map((x) => (x.id === p.id ? { ...x, hidden: !p.hidden } : x)));
    start(async () => {
      try { await setPhotoHidden(eventId, p.id, !p.hidden); }
      catch { setPhotos((xs) => xs.map((x) => (x.id === p.id ? { ...x, hidden: p.hidden } : x))); setError("Couldn’t update that photo."); }
    });
  }

  function remove(p: Photo) {
    if (!confirm("Delete this photo for good?")) return;
    setError(null);
    const before = photos;
    setPhotos((xs) => xs.filter((x) => x.id !== p.id));
    setOpen(null);
    start(async () => {
      try { await deletePhoto(eventId, p.id); }
      catch { setPhotos(before); setError("Couldn’t delete that photo."); }
    });
  }

  return (
    <>
      {hiddenCount > 0 && (
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} className="accent-[#2e1f3a]" />
          Show {hiddenCount} hidden photo{hiddenCount > 1 ? "s" : ""}
        </label>
      )}
      {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
        {list.map((p, i) => (
          <figure key={p.id} className="group relative mb-3 break-inside-avoid overflow-hidden rounded-2xl bg-stone-100">
            <button onClick={() => setOpen(i)} className="block w-full" aria-label={`Open photo${p.uploader_name ? ` by ${p.uploader_name}` : ""}`}>
              { }
              <img src={p.url} alt="" loading="lazy" width={p.width ?? undefined} height={p.height ?? undefined}
                className={`h-auto w-full transition duration-500 group-hover:scale-[1.03] ${p.hidden ? "opacity-40 grayscale" : ""}`} />
            </button>
            <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2 pt-6 text-xs text-white opacity-0 transition group-hover:opacity-100">
              {p.uploader_name ?? "A guest"} · {when(p.created_at)}
            </figcaption>
            {p.hidden && <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">Hidden</span>}
          </figure>
        ))}
      </div>

      {current && (
        <div className="no-print fixed inset-0 z-50 flex flex-col bg-black/95 text-white" onClick={() => setOpen(null)}>
          <div className="flex items-center justify-between gap-3 p-4" onClick={(e) => e.stopPropagation()}>
            <p className="min-w-0 truncate text-sm"><b>{current.uploader_name ?? "A guest"}</b> <span className="text-white/60">· {when(current.created_at)}</span></p>
            <div className="flex shrink-0 items-center gap-2">
              <a href={current.url} download target="_blank" rel="noreferrer" className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">Download</a>
              {canEdit && (
                <>
                  <button onClick={() => toggleHidden(current)} disabled={pending} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">{current.hidden ? "Unhide" : "Hide"}</button>
                  <button onClick={() => remove(current)} disabled={pending} className="rounded-full bg-red-500/80 px-3 py-1.5 text-xs font-semibold hover:bg-red-500">Delete</button>
                </>
              )}
              <button onClick={() => setOpen(null)} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-white/10"><Icon name="x" width={16} height={16} /></button>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6">
            { }
            <img src={current.url} alt="" className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
            {open! > 0 && <button onClick={(e) => { e.stopPropagation(); setOpen(open! - 1); }} aria-label="Previous" className="absolute left-3 grid size-11 place-items-center rounded-full bg-white/10 text-2xl hover:bg-white/20">‹</button>}
            {open! < list.length - 1 && <button onClick={(e) => { e.stopPropagation(); setOpen(open! + 1); }} aria-label="Next" className="absolute right-3 grid size-11 place-items-center rounded-full bg-white/10 text-2xl hover:bg-white/20">›</button>}
          </div>
        </div>
      )}
    </>
  );
}
