"use server";
import { revalidatePath } from "next/cache";
import { rsvpSubmissionSchema, type RsvpSubmission } from "@/lib/rsvp/logic";
import { submitRsvp } from "@/lib/rsvp/service";
import { createAdminClient } from "@/lib/supabase/admin";
import { smsNumber } from "@/lib/messaging/sms-text";

const ERRORS: Record<string, string> = {
  deadline_passed: "The RSVP deadline has passed. Please contact the hosts.",
  event_inactive: "RSVPs aren't open yet.",
  unknown_guest: "Something went wrong with your invitation.",
  unknown_session: "Something went wrong with your invitation.",
  too_many_plus_ones: "You added more plus-ones than your invitation allows.",
  not_found: "Invitation not found.",
};

export async function submitRsvpAction(slug: string, input: RsvpSubmission) {
  const parsed = rsvpSubmissionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Please check the form and try again." };
  const r = await submitRsvp(createAdminClient(), parsed.data, "web");
  if (!r.ok) return { ok: false, message: ERRORS[r.error] ?? "Error" };
  revalidatePath(`/${slug}`);
  return { ok: true, message: "Thank you! We received your RSVP." };
}

/**
 * A guest signs up for text updates on their RSVP page (web-form SMS consent): saves the number on the
 * guest it belongs to (or the first adult on the invitation) with the time they agreed.
 */
export async function textOptInAction(slug: string, token: string, phone: string, agreed: boolean) {
  if (!agreed) return { ok: false, message: "Please tick the box to agree to receive texts." };
  const to = smsNumber(String(phone));
  if (!to) return { ok: false, message: "Please enter a US or Canada mobile number, like (305) 555-0123." };
  const sb = createAdminClient();
  const { data: hh } = await sb.from("households")
    .select("id, event:events!inner(slug), guests(id, phone, is_plus_one, is_child, created_at)")
    .eq("token", String(token)).eq("event.slug", slug).maybeSingle();
  if (!hh) return { ok: false, message: "Invitation not found." };
  const guests = (hh.guests as { id: string; phone: string | null; is_plus_one: boolean; is_child: boolean; created_at: string }[])
    .sort((x, y) => x.created_at.localeCompare(y.created_at));
  const g = guests.find((x) => smsNumber(x.phone) === to) ?? guests.find((x) => !x.is_plus_one && !x.is_child) ?? guests[0];
  if (!g) return { ok: false, message: "Invitation not found." };
  const { error } = await sb.from("guests").update({ phone: to, sms_opt_out: false, sms_consent_at: new Date().toISOString() }).eq("id", g.id).eq("household_id", hh.id);
  if (error) return { ok: false, message: "Couldn't save. Please try again." };
  revalidatePath(`/${slug}`);
  const pretty = to.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
  return { ok: true, message: `Done! We'll text ${pretty} with updates. Reply STOP to any text to opt out.` };
}
