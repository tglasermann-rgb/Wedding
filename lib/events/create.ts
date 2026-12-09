import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { EVENT_TYPES } from "@/lib/event-types";
import { DEFAULT_TEMPLATES } from "@/lib/messaging/defaults";
import type { EventType } from "@/lib/types";

export interface NewEvent {
  title: string;
  hosts: string | null;
  slug: string;
  type: EventType;
  event_date: string | null;
  status: "draft" | "active";
  limits: { max_guests: number; max_messages: number };
}

/**
 * Creates an event with everything a new host expects: the type's sessions, a website from
 * its template, a floor plan and starter message templates. Used by the admin console and
 * by self-serve checkout. Returns the new id, or `taken` when the slug is in use.
 */
export async function createEventWithDefaults(sb: SupabaseClient, e: NewEvent): Promise<{ id: string } | { error: "taken" | string }> {
  const preset = EVENT_TYPES[e.type];
  const { data: ev, error } = await sb.from("events").insert(e).select("id").single();
  if (error) return { error: error.code === "23505" ? "taken" : error.message };
  await Promise.all([
    sb.from("event_sessions").insert(preset.defaultSessions.map((name, i) => ({ event_id: ev.id, name, sort: i }))),
    sb.from("event_sites").insert({ event_id: ev.id, theme_id: preset.defaultTheme, sections: preset.defaultSections({ title: e.title, hosts: e.hosts ?? "" }) }),
    sb.from("venue_layouts").insert({ event_id: ev.id, name: "Main venue" }),
    sb.from("message_templates").insert(DEFAULT_TEMPLATES.map((t) => ({ ...t, event_id: ev.id }))),
  ]);
  return { id: ev.id };
}

/** Finds a user by email, or creates one (email already confirmed). `password` only for new accounts. */
export async function findOrCreateUser(admin: SupabaseClient, email: string, password?: string): Promise<{ id: string; isNew: boolean } | null> {
  const { data: created } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.user) return { id: created.user.id, isNew: true };
  for (let page = 1; page <= 20; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    const hit = data.users.find((u) => u.email?.toLowerCase() === email);
    if (hit) return { id: hit.id, isNew: false };
    if (data.users.length < 1000) break;
  }
  return null;
}
