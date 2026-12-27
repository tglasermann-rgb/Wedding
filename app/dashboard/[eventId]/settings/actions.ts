"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { scheduleSubscriptionEnd } from "@/lib/billing/provision";
import { stripe } from "@/lib/billing/stripe";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { findOrCreateUser } from "@/lib/events/create";
import { AREAS, describeAccess, permissionsFromForm, roleFor, type Access, type Area } from "@/lib/permissions";
import { sendTeamInvite } from "@/lib/team";
import { generatePassword } from "@/lib/password";
import type { MemberRole } from "@/lib/types";
import type { ActionState } from "@/components/action-form";
import { matchTimeZone, safeTimeZone } from "@/lib/timezone";
import { newViewerToken } from "@/lib/viewer";

const path = (id: string) => `/dashboard/${id}/settings`;
const opt = z.string().optional().transform((v) => v || null);

export async function updateEvent(eventId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "settings" });
  const p = z.object({
    title: z.string().min(2), hosts: opt, event_date: opt, rsvp_deadline: opt, final_count_due: opt, timezone: z.string().transform((v, ctx) => matchTimeZone(v) ?? (ctx.addIssue({ code: "custom", message: "Pick a time zone from the list" }), z.NEVER)),
    meal_options: z.string().optional().transform((v) => [...new Set((v ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 12)),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const { error } = await supabase.from("events").update(p.data).eq("id", eventId);
  // A bought plan ends a week after the event, so moving the date moves the end.
  if (!error && p.data.event_date !== event.event_date) {
    await scheduleSubscriptionEnd(eventId, p.data.event_date).catch((e) => console.error("could not move the plan's end", e));
  }
  revalidatePath(`/dashboard/${eventId}`, "layout");
  revalidatePath(path(eventId));
  revalidatePath(`/${event.slug}`);
  return error ? { ok: false, message: error.message } : { ok: true, message: "Saved." };
}

export async function saveSession(eventId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "settings" });
  const p = z.object({
    id: opt, name: z.string().min(1), starts_at: opt, venue_name: opt, address: opt, map_url: opt, dress_code: opt, sort: z.coerce.number().default(0),
    invite_all: z.enum(["all", "chosen"]).default("all").transform((v) => v === "all"),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const { id, starts_at, ...rest } = p.data;
  // datetime-local is wall-clock time in the event's timezone; store as UTC
  const row = { ...rest, event_id: eventId, starts_at: starts_at ? zonedToUtc(starts_at, safeTimeZone(event.timezone)) : null };
  const { error } = id ? await supabase.from("event_sessions").update(row).eq("id", id) : await supabase.from("event_sessions").insert(row);
  revalidatePath(path(eventId));
  revalidatePath(`/dashboard/${eventId}/guests`);
  revalidatePath(`/${event.slug}`);
  return error ? { ok: false, message: error.message } : { ok: true, message: rest.invite_all ? "Saved." : "Saved. Now tick this event on the invitations of the guests you want, in Guests." };
}

export async function deleteSession(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "settings" });
  await supabase.from("event_sessions").delete().eq("id", id).eq("event_id", eventId);
  revalidatePath(path(eventId));
}

export async function addQuestion(eventId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "settings" });
  const label = String(fd.get("label") || "").trim();
  if (!label) return { ok: false, message: "Enter a question" };
  const options = String(fd.get("options") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const { error } = await supabase.from("rsvp_questions").insert({ event_id: eventId, label, kind: options.length ? "select" : "text", options });
  revalidatePath(path(eventId));
  return error ? { ok: false, message: error.message } : { ok: true, message: "Question added." };
}

export async function deleteQuestion(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "settings" });
  await supabase.from("rsvp_questions").delete().eq("id", id).eq("event_id", eventId);
  revalidatePath(path(eventId));
}

/** Convert "YYYY-MM-DDTHH:mm" wall time in `tz` to an ISO UTC string. */
function zonedToUtc(local: string, tz: string): string {
  const asUtc = new Date(local + ":00Z");
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(asUtc).reduce<Record<string, string>>((a, p) => ((a[p.type] = p.value), a), {});
  const tzWall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(asUtc.getTime() - (tzWall - asUtc.getTime())).toISOString();
}

/** Opens Stripe's billing portal (card, invoices, plan change, cancel) for the event's owner. */
export async function openBillingPortal(eventId: string) {
  const { role } = await requireEvent(eventId, { area: "settings" });
  if (role !== "owner") throw new Error("Only the event’s owner can manage billing.");
  const s = stripe();
  const { data: bill } = await createAdminClient().from("event_billing").select("stripe_customer_id").eq("event_id", eventId).maybeSingle();
  if (!s || !bill?.stripe_customer_id) throw new Error("This event has no billing account.");
  const portal = await s.billingPortal.sessions.create({ customer: bill.stripe_customer_id, return_url: `${env.appUrl()}${path(eventId)}` });
  redirect(portal.url);
}

// ---------- Team: owners add people and choose what each one can see or edit ----------

async function requireOwner(eventId: string) {
  const ctx = await requireEvent(eventId);
  if (!ctx.isOwner) throw new Error("Only the hosts can change who’s on the team.");
  return ctx;
}

/** The access chosen in the team form: a host (owner), or per-area permissions. */
function accessFromForm(fd: FormData): { role: MemberRole; permissions: Record<Area, Access> | null } {
  if (fd.get("kind") === "owner") return { role: "owner", permissions: null };
  const permissions = permissionsFromForm(fd);
  return { role: roleFor(permissions), permissions };
}

export async function inviteMember(eventId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { user, event } = await requireOwner(eventId);
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { ok: false, message: "That email doesn’t look right." };
  const { role, permissions } = accessFromForm(fd);
  if (permissions && !AREAS.some((a) => permissions[a] !== "none")) return { ok: false, message: "Give them access to at least one tab." };
  const admin = createAdminClient();
  // Someone new gets a password the host can pass on, so they can log in even if the email never arrives.
  const password = generatePassword();
  const person = await findOrCreateUser(admin, email, password);
  if (!person) return { ok: false, message: "We couldn’t create an account for that email. Try again." };
  if (person.id === user.id) return { ok: false, message: "You’re already on the team." };
  const { data: existing } = await admin.from("event_members").select("role").eq("event_id", eventId).eq("user_id", person.id).maybeSingle();
  if (existing) return { ok: false, message: `${email} is already on the team. Change their access below.` };
  const { error } = await admin.from("event_members").insert({ event_id: eventId, user_id: person.id, role, permissions });
  if (error) return { ok: false, message: error.message };
  const summary = role === "owner" ? "host, with full access" : describeAccess(permissions!);
  revalidatePath(path(eventId));
  const login = `${env.appUrl().replace(/^https?:\/\//, "")}/login`;
  // Never let a slow email provider keep the form spinning.
  const sent = await Promise.race([
    sendTeamInvite(admin, { email, eventId, hosts: event.hosts ?? event.title, invitedBy: user.email ?? "The hosts", summary }).then(() => true, () => false),
    new Promise<boolean>((r) => setTimeout(() => r(false), 8000)),
  ]);
  const mail = sent ? "We emailed them a login link." : "The invite email didn’t go out.";
  return person.isNew
    ? { ok: true, message: `Added ${email}. ${mail} They can also log in at ${login} with this email and password.`, secret: password }
    : { ok: true, message: `Added ${email}. ${mail} They already have an account, so they log in at ${login} with their usual password.` };
}

export async function updateMember(eventId: string, userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { user } = await requireOwner(eventId);
  if (userId === user.id) return { ok: false, message: "You can’t change your own access." };
  const { role, permissions } = accessFromForm(fd);
  if (permissions && !AREAS.some((a) => permissions[a] !== "none")) return { ok: false, message: "Give them access to at least one tab, or remove them." };
  const { error } = await createAdminClient().from("event_members").update({ role, permissions }).eq("event_id", eventId).eq("user_id", userId);
  revalidatePath(path(eventId));
  return error ? { ok: false, message: error.message } : { ok: true, message: "Saved." };
}

export async function removeMember(eventId: string, userId: string) {
  const { user } = await requireOwner(eventId);
  if (userId === user.id) throw new Error("You can’t remove yourself.");
  await createAdminClient().from("event_members").delete().eq("event_id", eventId).eq("user_id", userId);
  revalidatePath(path(eventId));
}

// ---------- View-only RSVP link for family (/v/<token>) ----------

/** Turns the link on with a new address (so an old, turned-off link never comes back), or off. Hosts only. */
export async function setViewerLink(eventId: string, on: boolean): Promise<string | null> {
  const { supabase, isOwner } = await requireEvent(eventId);
  if (!isOwner) throw new Error("Only the hosts can share the RSVP list.");
  const token = on ? newViewerToken() : null;
  const { error } = await supabase.from("events").update({ viewer_token: token }).eq("id", eventId);
  if (error) throw new Error(error.message);
  revalidatePath(path(eventId));
  return token ? `${env.appUrl()}/v/${token}` : null;
}
