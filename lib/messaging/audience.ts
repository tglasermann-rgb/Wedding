import { z } from "zod";
import { isInvitedTo } from "../sessions";
import { smsNumber } from "./sms-text";
import type { GuestWithContext, MessageChannel, RsvpStatus } from "../types";

export const audienceSchema = z.object({
  rsvp: z.array(z.enum(["pending", "yes", "no", "maybe"])).optional(),
  sessionId: z.string().optional(),
  tags: z.array(z.string()).optional(),
  side: z.string().optional(),
  householdIds: z.array(z.string()).optional(),
  includeChildren: z.boolean().optional(),
  /** Only invitations where nobody has an email we can send to (so they don't also get the email). */
  noEmail: z.boolean().optional(),
});
export type Audience = z.infer<typeof audienceSchema>;

/** Aggregate RSVP status of a guest: any yes > maybe > no > pending (optionally for one session). */
export function guestStatus(g: Pick<GuestWithContext, "rsvps" | "invited">, sessionId?: string): RsvpStatus {
  // Answers for an event the guest was later taken off are kept but don't count.
  const rs = g.rsvps.filter((r) => (sessionId ? r.session_id === sessionId : true) && isInvitedTo(g, r.session_id));
  if (rs.some((r) => r.status === "yes")) return "yes";
  if (rs.some((r) => r.status === "maybe")) return "maybe";
  if (rs.length > 0 && rs.every((r) => r.status === "no")) return "no";
  return "pending";
}

export function contactFor(g: GuestWithContext, channel: MessageChannel): string | null {
  if (channel === "email") return g.email_opt_out ? null : g.email || null;
  // Texts go from a US number, so only US/Canada (+1) phones can get them.
  if (channel === "sms") return g.sms_opt_out ? null : smsNumber(g.phone);
  return g.whatsapp_opt_out ? null : g.phone || null;
}

export function matchesAudience(g: GuestWithContext, a: Audience): boolean {
  if (a.includeChildren === false && g.is_child) return false;
  if (a.householdIds?.length && !a.householdIds.includes(g.household_id)) return false;
  if (a.side && g.household.side !== a.side) return false;
  if (a.tags?.length && !a.tags.some((t) => g.household.tags.includes(t))) return false;
  if (a.sessionId && !isInvitedTo(g, a.sessionId)) return false;
  if (a.rsvp?.length && !a.rsvp.includes(guestStatus(g, a.sessionId))) return false;
  return true;
}

export interface AudienceResult {
  recipients: { guest: GuestWithContext; to: string }[];
  skippedNoContact: GuestWithContext[];
}

/**
 * One message per invitation: every household that has at least one guest matching the audience gets a single
 * message, sent to the invitation's contact (the first person in it with an email / phone for that channel).
 * Invitations with no contact for the channel are reported once, by their first matching guest.
 */
export function resolveAudience(guests: GuestWithContext[], a: Audience, channel: MessageChannel): AudienceResult {
  const recipients: AudienceResult["recipients"] = [];
  const skippedNoContact: GuestWithContext[] = [];
  const contactOf = new Map<string, { guest: GuestWithContext; to: string }>();
  const hasEmail = new Set<string>();
  for (const g of guests) {
    const to = contactFor(g, channel);
    if (to && !contactOf.has(g.household_id)) contactOf.set(g.household_id, { guest: g, to });
    if (contactFor(g, "email")) hasEmail.add(g.household_id);
  }
  const done = new Set<string>();
  for (const g of guests) {
    if (done.has(g.household_id) || !matchesAudience(g, a)) continue;
    if (a.noEmail && hasEmail.has(g.household_id)) continue;
    done.add(g.household_id);
    const c = contactOf.get(g.household_id);
    if (c) recipients.push(c);
    else skippedNoContact.push(g);
  }
  return { recipients, skippedNoContact };
}
