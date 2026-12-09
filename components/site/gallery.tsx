"use client";
import { useCallback, useEffect, useState } from "react";
import type { TemplateId } from "@/lib/site/templates";

const GRID: Record<TemplateId, string> = {
  editorial: "grid grid-cols-2 gap-3 @3xl:grid-cols-4 @3xl:gap-4 [&>*:nth-child(5n+1)]:col-span-2 [&>*:nth-child(5n+1)]:row-span-2",
  garden: "grid grid-cols-2 gap-4 @3xl:grid-cols-3 @3xl:gap-6",
  minimal: "-mx-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-4 [scrollbar-width:none] [&>*]:w-[78%] [&>*]:shrink-0 [&>*]:snap-center @3xl:[&>*]:w-[38%]",
  golden: "columns-2 gap-4 @3xl:columns-3 [&>*]:mb-4",
  midnight: "grid grid-cols-2 gap-4 @3xl:grid-cols-3",
};
const ITEM: Record<TemplateId, string> = {
  editorial: "aspect-square",
  garden: "arch aspect-[3/4]",
  minimal: "aspect-[4/5]",
  golden: "rounded-[1.5rem]",
  midnight: "aspect-[4/5] p-1.5 border border-[color-mix(in_oklab,var(--site-accent)_60%,transparent)]",
};

export function Gallery({ images, template }: { images: string[]; template: TemplateId }) {
  const [open, setOpen] = useState<number | null>(null);
  const go = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + images.length) % images.length)), [images.length]);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, go]);

  return (
    <>
      <div className={GRID[template]}>
        {images.map((u, i) => (
          <button key={u + i} type="button" onClick={() => setOpen(i)} className={`rv-img group block w-full overflow-hidden ${ITEM[template]}`}>
            <img src={u} alt="" loading="lazy" className={`w-full object-cover transition duration-700 group-hover:scale-105 ${template === "golden" ? "h-auto rounded-[1.5rem]" : "h-full"} ${template === "garden" ? "arch" : ""}`} />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="site-lightbox" onClick={() => setOpen(null)} role="dialog" aria-modal="true">
          <img key={open} src={images[open]} alt="" onClick={(e) => e.stopPropagation()} />
          <button type="button" aria-label="Close" className="absolute right-5 top-4 text-3xl text-white/80 hover:text-white" onClick={() => setOpen(null)}>×</button>
          {images.length > 1 && <>
            <button type="button" aria-label="Previous" className="absolute left-3 top-1/2 -translate-y-1/2 p-3 text-4xl text-white/70 hover:text-white" onClick={(e) => { e.stopPropagation(); go(-1); }}>‹</button>
            <button type="button" aria-label="Next" className="absolute right-3 top-1/2 -translate-y-1/2 p-3 text-4xl text-white/70 hover:text-white" onClick={(e) => { e.stopPropagation(); go(1); }}>›</button>
            <div className="absolute bottom-5 text-sm tracking-widest text-white/60">{open + 1} / {images.length}</div>
          </>}
        </div>
      )}
    </>
  );
}
