import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { envelopeImageUrl, loadInvitation } from "@/lib/invitation-data";
import { invHash, inviteFonts } from "@/lib/invitation";
import { fontsHref } from "@/lib/site/templates";
import { Invitation } from "@/components/invite/invitation";

const load = cache((slug: string, token: string | null) => loadInvitation(createAdminClient(), { slug }, token));

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ i?: string }> }): Promise<Metadata> {
  const [{ slug }, { i }] = await Promise.all([params, searchParams]);
  const d = await load(slug, i ?? null);
  if (!d) return {};
  const title = d.data.guestName ? `${d.data.guestName}, you're invited` : `You're invited — ${d.data.hosts}`;
  const image = envelopeImageUrl(slug, i, invHash(d.inv));
  return {
    title,
    description: `${d.data.hosts} · ${d.data.dateText}. Tap to open your invitation.`,
    // WhatsApp, iMessage and email apps show the envelope (with the guest's name) as the link preview.
    openGraph: { title, description: "Tap to open your invitation", images: [{ url: image, width: 1200, height: 800 }] },
    twitter: { card: "summary_large_image", images: [image] },
    robots: { index: false },
  };
}

export default async function InvitePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ i?: string }> }) {
  const [{ slug }, { i }] = await Promise.all([params, searchParams]);
  const d = await load(slug, i ?? null);
  if (!d) notFound();
  return (
    <main>
      <link rel="stylesheet" href={fontsHref(inviteFonts(d.inv))} precedence="site-fonts" />
      <Invitation data={d.data} inv={d.inv} />
    </main>
  );
}
