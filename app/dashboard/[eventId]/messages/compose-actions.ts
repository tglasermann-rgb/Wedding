"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { loadGuests } from "@/lib/data";
import { audienceSchema, resolveAudience } from "@/lib/messaging/audience";
import type { ActionState } from "@/components/action-form";
import { createCampaign } from "./actions";

const composeSchema = z.object({
  channel: z.enum(["email", "whatsapp"]),
  preset: z.string().min(1).max(60),
  subject: z.string().max(200).optional(),
  body: z.string().min(1, "Write a message first.").max(4000),
  wa_template_name: z.string().max(120).optional(),
});

function audienceFrom(fd: FormData) {
  return audienceSchema.parse({
    rsvp: fd.getAll("rsvp").map(String).filter(Boolean),
    sessionId: String(fd.get("sessionId") || "") || undefined,
    tags: [],
    side: String(fd.get("side") || "") || undefined,
    includeChildren: fd.get("includeChildren") ? true : false,
  });
}

/** Live recipient count for the composer's audience picker. */
export async function countRecipients(eventId: string, fd: FormData) {
  const { supabase } = await requireEvent(eventId);
  const channel = fd.get("channel") === "whatsapp" ? "whatsapp" : "email";
  const r = resolveAudience(await loadGuests(supabase, eventId), audienceFrom(fd), channel);
  return { recipients: r.recipients.length, skipped: r.skippedNoContact.length };
}

/** Saves the composed text as a template, then sends or schedules it like any campaign. */
export async function sendComposed(eventId: string, state: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const { supabase } = await requireEvent(eventId, { edit: true });
    if (!fd.get("consent")) return { ok: false, message: "Please confirm your guests expect to hear from you." };
    const p = composeSchema.parse(Object.fromEntries(["channel", "preset", "subject", "body", "wa_template_name"].map((k) => [k, fd.get(k) ?? undefined])));
    const stamp = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const { data: tpl, error } = await supabase.from("message_templates").insert({
      event_id: eventId,
      channel: p.channel,
      name: `${p.preset} · ${stamp}`,
      subject: p.channel === "email" ? p.subject || p.preset : null,
      body: p.body,
      wa_template_name: p.channel === "whatsapp" ? p.wa_template_name || "event_invitation" : null,
      wa_language: "en_US",
    }).select("id").single();
    if (error) throw error;
    fd.set("templateId", tpl.id);
    fd.set("name", p.preset);
    const r = await createCampaign(eventId, state, fd);
    revalidatePath(`/dashboard/${eventId}`);
    return r;
  } catch (e) {
    const msg = e instanceof z.ZodError ? e.issues[0].message : (e as Error).message;
    return { ok: false, message: msg };
  }
}
