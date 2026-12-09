import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { PHOTO_BUCKET } from "@/lib/photos";
import { Mark } from "@/components/brand/logo";
import { PhotoUploader } from "./uploader";

export const metadata: Metadata = { title: "Share your photos", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Public page behind the table QR code: guests add their photos to the event album. */
export default async function SharePhotos({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{6,64}$/.test(token)) notFound();
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("id, title, hosts, status, photos_enabled, event_date").eq("photo_token", token).maybeSingle();
  if (!event || event.status === "archived") notFound();
  const { data: recent } = event.photos_enabled
    ? await sb.from("photos").select("id, path").eq("event_id", event.id).eq("hidden", false).order("created_at", { ascending: false }).limit(9)
    : { data: [] };
  const urls = (recent ?? []).map((p) => ({ id: p.id, url: sb.storage.from(PHOTO_BUCKET).getPublicUrl(p.path).data.publicUrl }));
  const name = event.hosts ?? event.title;

  return (
    <main className="min-h-screen bg-linen text-aubergine">
      <div className="mx-auto max-w-md px-5 pb-16 pt-10">
        <header className="text-center">
          <Mark size={44} animate className="mx-auto" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-marigold-dark">Share your photos</p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-balance">{name}</h1>
          <p className="mt-3 text-stone-600">Add the moments you captured today. They’ll go straight into the album for {name}.</p>
        </header>

        {event.photos_enabled ? (
          <PhotoUploader token={token} />
        ) : (
          <p className="mt-10 rounded-3xl bg-white p-6 text-center text-stone-600 ring-1 ring-stone-200">The album isn’t taking new photos right now.</p>
        )}

        {urls.length > 0 && (
          <section className="mt-12">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-500">Latest from the party</h2>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {urls.map((p) => (
                 
                <img key={p.id} src={p.url} alt="" loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
              ))}
            </div>
          </section>
        )}
        <p className="mt-12 text-center text-[11px] uppercase tracking-[0.25em] text-stone-400">Made with Celebrate</p>
        <p className="mt-2 text-center text-xs text-stone-400">By uploading you agree to our <Link href="/terms" className="underline">Terms</Link> · <Link href="/privacy" className="underline">Privacy</Link></p>
      </div>
    </main>
  );
}
