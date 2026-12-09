"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createEventWithDefaults, findOrCreateUser } from "@/lib/events/create";
import { isReservedSlug } from "@/lib/billing/plans";
import type { ActionState } from "@/components/action-form";
import type { EventType } from "@/lib/types";
import { generatePassword } from "@/lib/password";

const createSchema = z.object({
  title: z.string().min(2),
  hosts: z.string().optional(),
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}[a-z0-9]$/, "Slug: lowercase letters, numbers and hyphens only"),
  type: z.enum(["wedding", "bar_mitzvah", "bat_mitzvah", "brit_milah", "quinceanera", "generic"]),
  event_date: z.string().optional(),
  owner_email: z.string().email(),
  max_guests: z.coerce.number().int().positive().default(300),
  max_messages: z.coerce.number().int().positive().default(2000),
  activate: z.string().optional(),
});

export async function createEvent(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const p = createSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const d = p.data;
  if (isReservedSlug(d.slug)) return { ok: false, message: "That slug is reserved" };
  const created = await createEventWithDefaults(supabase, {
    title: d.title, hosts: d.hosts || null, slug: d.slug, type: d.type as EventType, event_date: d.event_date || null,
    status: d.activate ? "active" : "draft", limits: { max_guests: d.max_guests, max_messages: d.max_messages },
  });
  if ("error" in created) return { ok: false, message: created.error === "taken" ? "That slug is already taken" : created.error };

  // Give the owner an account with a password (no email needed). Existing accounts keep their password.
  const admin = createAdminClient();
  const ownerEmail = d.owner_email.toLowerCase();
  const password = generatePassword();
  const owner = await findOrCreateUser(admin, ownerEmail, password);
  const isNew = owner?.isNew ?? false;
  if (owner) await admin.from("event_members").upsert({ event_id: created.id, user_id: owner.id, role: "owner" });
  else await supabase.from("event_invites").insert({ event_id: created.id, email: ownerEmail, role: "owner" });

  revalidatePath("/admin", "layout");
  return isNew
    ? { ok: true, message: `Event created. ${ownerEmail} can log in at ${env.appUrl()}/login with this password.`, secret: password }
    : { ok: true, message: `Event created. ${ownerEmail} already has an account and will see the event when they log in. Use Users → Reset password if they need a new one.` };
}

export async function setEventStatus(fd: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(fd.get("id"));
  const status = z.enum(["draft", "active", "archived"]).parse(fd.get("status"));
  await supabase.from("events").update({ status }).eq("id", id);
  revalidatePath("/admin", "layout");
}

const limitsSchema = z.object({
  id: z.string().uuid(),
  max_guests: z.coerce.number().int().min(1).max(100_000),
  max_messages: z.coerce.number().int().min(0).max(1_000_000),
});

export async function updateLimits(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const p = limitsSchema.safeParse(Object.fromEntries(fd));
  if (!p.success) return { ok: false, message: p.error.issues[0].message };
  const { id, ...limits } = p.data;
  const { error } = await supabase.from("events").update({ limits }).eq("id", id);
  revalidatePath("/admin", "layout");
  return error ? { ok: false, message: error.message } : { ok: true, message: "Limits saved." };
}

/** Sends a test email to the signed-in admin and reports exactly what the provider answered. */
export async function sendTestEmail(): Promise<{ ok: boolean; message: string }> {
  const { user } = await requireAdmin();
  const cfg = env.sender();
  if (!cfg) return { ok: false, message: "Email isn't connected: SENDER_API_KEY or EMAIL_FROM is missing in Vercel." };
  if (!user.email) return { ok: false, message: "Your account has no email address." };
  const { emailProvider } = await import("@/lib/messaging/dispatcher");
  const r = await emailProvider().send({
    to: user.email,
    subject: "Celebrate test email",
    html: `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#2b1d33"><h2>It works 🎉</h2><p>This test was sent from <b>${cfg.fromName} &lt;${cfg.fromEmail}&gt;</b> through Sender.</p></div>`,
    text: "It works! This test was sent from Celebrate through Sender.",
  });
  return r.ok
    ? { ok: true, message: `Sent to ${user.email} from ${cfg.fromEmail}${r.providerId ? ` (id ${r.providerId})` : ""}. Check your inbox and spam.` }
    : { ok: false, message: `Sender refused it: ${r.error}` };
}
