import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { EventRow, MemberRole } from "./types";

export interface SessionUser { id: string; email: string | null }

/**
 * Signed-in user for this request. Memoized per request with React cache(), so the
 * layout, the page and any nested component share one lookup. getClaims() verifies
 * the JWT locally when the project uses asymmetric signing keys (no network hop).
 */
const loadUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const user: SessionUser | null = claims?.sub ? { id: claims.sub, email: (claims.email as string | undefined) ?? null } : null;
  return { supabase, user };
});

export async function requireUser() {
  const { supabase, user } = await loadUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export const isPlatformAdmin = cache(async (): Promise<boolean> => {
  const { supabase } = await loadUser();
  const { data } = await supabase.rpc("is_platform_admin");
  return data === true;
});

export async function requireAdmin() {
  const ctx = await requireUser();
  if (!(await isPlatformAdmin())) notFound();
  return ctx;
}

/** One parallel round of queries per request, shared by layout and page. */
const loadEvent = cache(async (eventId: string) => {
  const { supabase, user } = await requireUser();
  const [{ data: event }, { data: role }, admin] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).maybeSingle<EventRow>(),
    supabase.rpc("event_role", { eid: eventId }),
    isPlatformAdmin(),
  ]);
  return { supabase, user, event, role: role as MemberRole | null, admin };
});

/** Loads an event the current user can access (RLS enforces membership). */
export async function requireEvent(eventId: string, opts: { edit?: boolean } = {}) {
  const { supabase, user, event, role, admin } = await loadEvent(eventId);
  if (!event) notFound();
  const canEdit = admin || role === "owner" || role === "editor";
  if (opts.edit && !canEdit) throw new Error("You don’t have permission to edit this event.");
  return { supabase, user, event, role: role ?? (admin ? "owner" : "viewer"), canEdit };
}
