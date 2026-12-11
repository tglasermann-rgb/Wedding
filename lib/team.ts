import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { emailProvider } from "@/lib/messaging/dispatcher";
import { describeAccess, effectiveAccess } from "@/lib/permissions";
import type { MemberRole } from "@/lib/types";

export interface TeamMember { userId: string; email: string; role: MemberRole; permissions: unknown; summary: string }

/** The event's team with their emails (read with the service role; call only after checking the viewer is an owner). */
export async function loadTeam(admin: SupabaseClient, eventId: string): Promise<TeamMember[]> {
  const { data: rows } = await admin.from("event_members").select("user_id, role, permissions").eq("event_id", eventId).order("created_at");
  const out = await Promise.all((rows ?? []).map(async (r) => {
    const { data } = await admin.auth.admin.getUserById(r.user_id);
    const role = r.role as MemberRole;
    return { userId: r.user_id, email: data.user?.email ?? "(unknown)", role, permissions: r.permissions,
      summary: role === "owner" ? "Host · full access and manages the team" : describeAccess(effectiveAccess({ role, permissions: r.permissions })) };
  }));
  return out;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Tells someone they were added to an event, with a one-time link straight into its dashboard. */
export async function sendTeamInvite(admin: SupabaseClient, p: { email: string; eventId: string; hosts: string; invitedBy: string; summary: string }) {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: p.email });
  if (error || !data.properties?.hashed_token) throw new Error(error?.message ?? "Could not create a login link");
  const app = env.appUrl();
  const link = `${app}/auth/callback?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=magiclink&next=${encodeURIComponent(`/dashboard/${p.eventId}`)}`;
  const host = app.replace(/^https?:\/\//, "");
  const html = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#faf5ef;font-family:Helvetica,Arial,sans-serif;color:#2e1f3a;line-height:1.55">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;padding:32px"><tr><td>
<h1 style="margin:0 0 16px;font-size:24px">You’re on the team for ${esc(p.hosts)}</h1>
<p style="margin:0 0 12px">${esc(p.invitedBy)} added you to their celebration on Celebrate.</p>
<p style="margin:0 0 16px;color:#7b6c7e;font-size:14px">Your access: ${esc(p.summary)}.</p>
<p style="text-align:center;margin:28px 0"><a href="${esc(link)}" style="background:#2e1f3a;color:#faf5ef;padding:13px 30px;border-radius:999px;text-decoration:none;font-weight:600">Open the dashboard</a></p>
<p style="margin:0;color:#7b6c7e;font-size:14px">The button works once and expires in an hour. Afterwards, log in at <a href="${app}/login" style="color:#2e1f3a">${esc(host)}/login</a> with this email.</p>
</td></tr></table></td></tr></table></body></html>`;
  const r = await emailProvider().send({
    to: p.email, subject: `You’re on the team for ${p.hosts}`, html,
    text: `${p.invitedBy} added you to ${p.hosts} on Celebrate.\nYour access: ${p.summary}.\n\nOpen the dashboard: ${link}\n\nThe link works once and expires in an hour. Afterwards, log in at ${app}/login with this email.`,
  });
  if (!r.ok) throw new Error(r.error ?? "Email failed");
}
