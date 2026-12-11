import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { effectiveAccess, type Area } from "./permissions";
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
  const [{ data: event }, { data: member }, admin] = await Promise.all([
    supabase.from("events").select("*").eq("id", eventId).maybeSingle<EventRow>(),
    supabase.from("event_members").select("role, permissions").eq("event_id", eventId).eq("user_id", user.id).maybeSingle<{ role: MemberRole; permissions: unknown }>(),
    isPlatformAdmin(),
  ]);
  const role = member?.role ?? null;
  return { supabase, user, event, role, admin, access: effectiveAccess({ role, permissions: member?.permissions, admin }) };
});

/**
 * Loads an event the current user can access (RLS enforces membership).
 * With `area`, the member must be able to see that tab (else 404), and `canEdit` is their edit right there;
 * with `edit`, they must be able to edit it. Without `area` (home, layout), `canEdit` means "edits anything".
 */
export async function requireEvent(eventId: string, opts: { edit?: boolean; area?: Area } = {}) {
  const { supabase, user, event, role, admin, access } = await loadEvent(eventId);
  if (!event) notFound();
  if (opts.area && access[opts.area] === "none") notFound();
  const canEdit = opts.area ? access[opts.area] === "edit" : Object.values(access).includes("edit");
  if (opts.edit && !canEdit) throw new Error("You don’t have permission to change this.");
  const isOwner = admin || role === "owner";
  return { supabase, user, event, role: role ?? (admin ? "owner" : "viewer"), canEdit, access, isOwner };
}
