import "server-only";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Resolves an invitation token to its event and redirects to the invitation or RSVP page (home if unknown). */
export async function shortLinkRedirect(req: Request, token: string, to: "invite" | "rsvp") {
  const home = new URL("/", req.url);
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(token)) return NextResponse.redirect(home);
  const { data } = await createAdminClient().from("households").select("token, event:events!inner(slug)").eq("token", token).maybeSingle();
  const slug = (data?.event as unknown as { slug: string } | null)?.slug;
  if (!slug) return NextResponse.redirect(home);
  const path = to === "invite" ? `/${slug}/invite?i=${encodeURIComponent(token)}` : `/${slug}?i=${encodeURIComponent(token)}`;
  return NextResponse.redirect(new URL(path, req.url));
}
