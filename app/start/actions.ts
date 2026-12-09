"use server";

import { env } from "@/lib/env";
import { EVENT_TYPES } from "@/lib/event-types";
import { parseLead, type LeadInput } from "@/lib/leads";
import { emailProvider } from "@/lib/messaging/dispatcher";
import { createAdminClient } from "@/lib/supabase/admin";
import type { EventType } from "@/lib/types";

export type LeadState = { ok?: boolean; error?: string; name?: string } | null;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function submitLead(_prev: LeadState, fd: FormData): Promise<LeadState> {
  // Bots fill every field; people never see this one.
  if (String(fd.get("company") ?? "").trim()) return { ok: true, name: "" };

  const parsed = parseLead(fd);
  if (!parsed.ok) return { error: parsed.error };
  const lead = parsed.lead;
  if (lead.event_type && !(lead.event_type in EVENT_TYPES)) lead.event_type = null;

  const admin = createAdminClient();
  // A double click or a quick resend shouldn't create two leads.
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: recent } = await admin.from("leads").select("id").eq("email", lead.email).gte("created_at", since).limit(1);
  if (recent?.length) return { ok: true, name: lead.name.split(" ")[0] };

  const { count } = await admin.from("leads").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 60 * 60_000).toISOString());
  if ((count ?? 0) > 200) return { error: "We’re getting a lot of requests right now. Please try again in a few minutes." };

  const { error } = await admin.from("leads").insert(lead);
  if (error) {
    console.error("lead insert failed", error.message);
    return { error: "Something went wrong on our side. Please try again." };
  }

  await notifyAdmins(admin, lead).catch((e) => console.error("lead notify failed", e));
  return { ok: true, name: lead.name.split(" ")[0] };
}

async function notifyAdmins(admin: ReturnType<typeof createAdminClient>, lead: LeadInput) {
  if (!env.sender()) return; // Email isn't connected yet: the lead is still in /admin/leads.
  const { data: rows } = await admin.from("platform_admins").select("user_id");
  const emails = (await Promise.all((rows ?? []).map((r) => admin.auth.admin.getUserById(r.user_id).then((u) => u.data.user?.email))))
    .filter((e): e is string => !!e);
  if (!emails.length) return;
  const type = lead.event_type ? EVENT_TYPES[lead.event_type as EventType]?.label ?? lead.event_type : "Not said";
  const rows2: [string, string | null][] = [
    ["Name", lead.name], ["Email", lead.email], ["Phone", lead.phone], ["Event", type],
    ["Date", lead.event_date], ["Guests", lead.guest_count?.toString() ?? null], ["Message", lead.message],
  ];
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#2b1d33"><h2 style="margin:0 0 12px">New request from ${esc(lead.name)}</h2><table cellpadding="6">${rows2
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="color:#78716c;vertical-align:top">${k}</td><td style="white-space:pre-wrap">${esc(v!)}</td></tr>`)
    .join("")}</table><p><a href="${env.appUrl()}/admin/leads">Open in Celebrate</a></p></div>`;
  const provider = emailProvider();
  await Promise.all(emails.map((to) => provider.send({ to, subject: `New Celebrate request: ${lead.name}`, html, replyTo: lead.email })));
}

