import type { Metadata } from "next";
import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { env } from "@/lib/env";
import { PHOTO_BUCKET } from "@/lib/photos";
import { qrSvg } from "@/lib/qr";
import type { PhotoRow } from "@/lib/types";
import { Icon } from "@/components/icons";
import { PhotoWall } from "./photo-wall";
import { AlbumToggle } from "./album-toggle";

export const metadata: Metadata = { title: "Photos" };

export default async function PhotosPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, event, canEdit } = await requireEvent(eventId, { area: "photos" });
  const { data } = await supabase.from("photos").select("*").eq("event_id", eventId).order("created_at", { ascending: false }).limit(1000);
  const photos = ((data ?? []) as PhotoRow[]).map((p) => ({ ...p, url: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(p.path).data.publicUrl }));
  const shareUrl = `${env.appUrl()}/p/${event.photo_token}`;
  const qr = await qrSvg(shareUrl, { margin: 0 });
  const people = new Set(photos.map((p) => p.uploader_name).filter(Boolean)).size;
  const hidden = photos.filter((p) => p.hidden).length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">Guest album</p>
          <h1 className="font-display text-4xl font-bold tracking-tight">Photos</h1>
        </div>
        {canEdit && <AlbumToggle eventId={eventId} enabled={event.photos_enabled} />}
      </header>

      <section className="grid gap-5 overflow-hidden rounded-3xl bg-gradient-to-br from-aubergine to-[#4a2f5c] p-6 text-linen shadow-lg shadow-aubergine/20 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
        <div className="mx-auto w-36 rounded-2xl bg-white p-3 [&_svg]:h-auto [&_svg]:w-full sm:mx-0" role="img" aria-label="QR code for guests to upload photos" dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-marigold">Every guest is a photographer</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">Put this code on the tables.</h2>
          <p className="mt-2 max-w-xl text-linen/75">Guests scan it, pick photos from their phone and they land here. No app, no sign-up.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/dashboard/${eventId}/photos/poster`} className="rounded-full bg-marigold px-5 py-2.5 text-sm font-semibold text-aubergine transition hover:-translate-y-0.5">Print table cards</Link>
            <a href={shareUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold transition hover:bg-white/20">
              Open upload page <Icon name="external" width={14} height={14} />
            </a>
          </div>
          <p className="mt-3 truncate text-xs text-linen/50">{shareUrl}</p>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-3">
        {([["Photos", photos.length - hidden], ["Guests sharing", people], ["Hidden", hidden]] as const).map(([l, n]) => (
          <div key={l} className="rounded-2xl border border-stone-200 bg-white px-4 py-3">
            <p className="text-xs text-stone-500 sm:text-sm">{l}</p>
            <p className="font-display text-2xl font-bold tabular-nums sm:text-3xl">{n}</p>
          </div>
        ))}
      </div>

      {photos.length === 0 ? (
        <div className="grid place-items-center rounded-3xl border-2 border-dashed border-stone-200 px-6 py-16 text-center">
          <p className="text-4xl">📸</p>
          <p className="mt-3 font-display text-xl font-bold">No photos yet</p>
          <p className="mt-1 max-w-sm text-stone-500">When guests scan the table cards, their photos will appear here as they arrive.</p>
        </div>
      ) : (
        <PhotoWall eventId={eventId} photos={photos} canEdit={canEdit} />
      )}
    </div>
  );
}
