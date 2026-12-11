import type { Metadata } from "next";
import Link from "next/link";
import { requireEvent } from "@/lib/auth";
import { env } from "@/lib/env";
import { qrSvg } from "@/lib/qr";
import { Mark } from "@/components/brand/logo";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Photo table cards" };

/** Printable table cards: two per US Letter / A4 page, with the album QR code. */
export default async function PhotoPoster({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { event } = await requireEvent(eventId, { area: "photos" });
  const url = `${env.appUrl()}/p/${event.photo_token}`;
  const qr = await qrSvg(url, { margin: 0 });
  const name = event.hosts ?? event.title;

  const card = (
    <div className="flex flex-col items-center justify-center rounded-[28px] border-2 border-aubergine/15 bg-linen px-8 py-10 text-center text-aubergine print:break-inside-avoid">
      <Mark size={40} />
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.25em] text-marigold-dark">{name}</p>
      <h2 className="mt-2 font-display text-4xl font-bold tracking-tight">Share your photos</h2>
      <p className="mt-2 max-w-xs text-stone-600">Scan with your phone camera and add your pictures to our album.</p>
      <div className="mt-6 w-48 rounded-2xl bg-white p-3 [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="mt-5 text-[11px] uppercase tracking-[0.25em] text-stone-400">No app needed</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href={`/dashboard/${eventId}/photos`} className="text-sm text-stone-500 hover:text-aubergine">← Photos</Link>
          <h1 className="font-display text-3xl font-bold tracking-tight">Table cards</h1>
          <p className="text-sm text-stone-500">Two cards per page. Cut along the middle and fold or frame them.</p>
        </div>
        <PrintButton />
      </div>
      <div className="grid gap-6 print:gap-[10mm]">
        {card}
        {card}
      </div>
    </div>
  );
}
