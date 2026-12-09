"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MAX_FILES_PER_REQUEST, MAX_PHOTO_BYTES, PHOTO_BUCKET, photoExt } from "@/lib/photos";

const NAME_KEY = "celebrate.photo-name";
const MAX_EDGE = 2400;

type Item = { id: string; file: File; preview: string; state: "waiting" | "uploading" | "done" | "error" };

/** Shrinks big photos to a sensible size before upload; returns the original when the browser can't decode it. */
async function prepare(file: File): Promise<{ blob: Blob; type: string; name: string; width?: number; height?: number }> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    if (scale === 1 && file.size < 3_000_000 && file.type === "image/jpeg") return { blob: file, type: file.type, name: file.name, width: w, height: h };
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.86));
    if (blob) return { blob, type: "image/jpeg", name: file.name.replace(/\.\w+$/, "") + ".jpg", width: w, height: h };
  } catch {
    /* e.g. HEIC on browsers that can't decode it: send as is */
  }
  return { blob: file, type: file.type, name: file.name };
}

export function PhotoUploader({ token }: { token: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [sent, setSent] = useState(0);

  useEffect(() => {
    try { setName(localStorage.getItem(NAME_KEY) ?? ""); } catch { /* storage blocked */ }
  }, []);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function pick(files: FileList | null) {
    if (!files?.length) return;
    setMessage(null);
    const list = [...files];
    const ok = list.filter((f) => photoExt(f.type, f.name) && f.size <= MAX_PHOTO_BYTES);
    const skipped = list.length - ok.length;
    const room = MAX_FILES_PER_REQUEST;
    const chosen = ok.slice(0, room);
    const next: Item[] = chosen.map((f) => ({ id: crypto.randomUUID(), file: f, preview: URL.createObjectURL(f), state: "waiting" }));
    previews.current.push(...next.map((i) => i.preview));
    setItems(next);
    const notes = [];
    if (skipped) notes.push(`${skipped} file${skipped > 1 ? "s were" : " was"} skipped (photos up to 15 MB only)`);
    if (ok.length > room) notes.push(`we'll send the first ${room} — add the rest after`);
    if (notes.length) setMessage({ tone: "bad", text: notes.join("; ") + "." });
  }

  async function upload() {
    if (!items.length || busy) return;
    setBusy(true);
    setMessage(null);
    try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* storage blocked */ }
    const set = (id: string, state: Item["state"]) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, state } : x)));
    try {
      const prepared = await Promise.all(items.map((i) => prepare(i.file)));
      const sign = await fetch("/api/photos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "sign", token, files: prepared.map((p) => ({ type: p.type, name: p.name, size: p.blob.size })) }),
      }).then((r) => r.json());
      if (!sign.ok) throw new Error(sign.message);

      const storage = createClient().storage.from(PHOTO_BUCKET);
      const done: { path: string; width?: number; height?: number }[] = [];
      for (let k = 0; k < items.length; k++) {
        set(items[k].id, "uploading");
        const { path, token: t } = sign.uploads[k];
        const { error } = await storage.uploadToSignedUrl(path, t, prepared[k].blob, { contentType: prepared[k].type });
        if (error) { set(items[k].id, "error"); continue; }
        set(items[k].id, "done");
        done.push({ path, width: prepared[k].width, height: prepared[k].height });
      }
      if (!done.length) throw new Error("The upload didn’t go through. Check your connection and try again.");

      const conf = await fetch("/api/photos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "confirm", token, name: name.trim(), photos: done }),
      }).then((r) => r.json());
      if (!conf.ok) throw new Error(conf.message);
      setSent((s) => s + conf.saved);
      setMessage({ tone: "ok", text: conf.saved === items.length ? "" : `${conf.saved} of ${items.length} photos were added.` });
      setItems((xs) => xs.filter((x) => x.state !== "done"));
    } catch (e) {
      setMessage({ tone: "bad", text: e instanceof Error && e.message ? e.message : "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  const left = items.filter((i) => i.state !== "done").length;

  return (
    <div className="mt-8 space-y-4">
      {sent > 0 && items.length === 0 && (
        <div className="rounded-3xl bg-aubergine p-6 text-center text-linen">
          <p className="text-4xl">🎉</p>
          <p className="mt-2 font-display text-2xl font-bold">Thank you{name.trim() ? `, ${name.trim().split(" ")[0]}` : ""}!</p>
          <p className="mt-1 text-sm text-linen/75">{sent} photo{sent > 1 ? "s are" : " is"} in the album.</p>
          {message?.text && <p className="mt-2 text-sm text-marigold">{message.text}</p>}
        </div>
      )}

      <label className="block rounded-3xl bg-white p-5 ring-1 ring-stone-200">
        <span className="text-sm font-semibold">Your name <span className="font-normal text-stone-500">(optional)</span></span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="So they know who took it" className="mt-2 w-full rounded-xl border border-stone-200 bg-linen px-4 py-3 text-base outline-none focus:border-marigold focus:ring-2 focus:ring-marigold/30" />
      </label>

      <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />

      {items.length === 0 ? (
        <button onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-marigold/60 bg-white px-6 py-10 transition active:scale-[.99]">
          <span className="grid size-16 place-items-center rounded-2xl bg-marigold text-3xl">📸</span>
          <span className="font-display text-xl font-bold">{sent ? "Add more photos" : "Choose photos"}</span>
          <span className="text-sm text-stone-500">Up to {MAX_FILES_PER_REQUEST} at a time</span>
        </button>
      ) : (
        <div className="rounded-3xl bg-white p-4 ring-1 ring-stone-200">
          <div className="grid grid-cols-3 gap-2">
            {items.map((i) => (
              <div key={i.id} className="relative aspect-square overflow-hidden rounded-xl bg-stone-100">
                { }
                <img src={i.preview} alt="" className={`h-full w-full object-cover transition ${i.state === "uploading" ? "opacity-60" : ""}`} />
                {i.state !== "waiting" && (
                  <span className={`absolute inset-0 grid place-items-center text-lg font-bold ${i.state === "error" ? "bg-red-500/60 text-white" : i.state === "done" ? "bg-emerald-500/50 text-white" : ""}`}>
                    {i.state === "uploading" ? <span className="size-7 animate-spin rounded-full border-[3px] border-white border-t-transparent" /> : i.state === "done" ? "✓" : "!"}
                  </span>
                )}
              </div>
            ))}
          </div>
          <button onClick={upload} disabled={busy} className="mt-4 w-full rounded-2xl bg-aubergine py-4 text-lg font-semibold text-linen transition active:scale-[.98] disabled:opacity-70">
            {busy ? "Sending…" : `Add ${left} photo${left === 1 ? "" : "s"} to the album`}
          </button>
          {!busy && <button onClick={() => setItems([])} className="mt-2 w-full py-2 text-sm text-stone-500">Choose different photos</button>}
        </div>
      )}

      {message?.tone === "bad" && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{message.text}</p>}
    </div>
  );
}
