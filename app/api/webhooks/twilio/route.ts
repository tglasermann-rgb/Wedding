import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyStatus } from "@/lib/messaging/dispatcher";
import { twilioErrorText, twilioStatus, verifyTwilioSignature } from "@/lib/messaging/sms";
import { parseReply } from "@/lib/rsvp/logic";
import { setGuestStatusAllSessions } from "@/lib/rsvp/service";

/**
 * Twilio webhooks for text messages, both on this one URL:
 *  - delivery status callbacks (sent with each message), and
 *  - incoming texts (set as the number's / Messaging Service's "A message comes in" URL).
 * A reply of yes / no / maybe saves the RSVP; STOP marks the guest as opted out (Twilio itself confirms and blocks).
 */
export async function POST(req: NextRequest) {
  const cfg = env.twilio();
  if (!cfg) return new NextResponse("not configured", { status: 404 });
  const params = Object.fromEntries(new URLSearchParams(await req.text())) as Record<string, string>;
  // Twilio signs the exact public URL it called.
  const url = `${env.appUrl()}/api/webhooks/twilio${req.nextUrl.search}`;
  if (!verifyTwilioSignature(cfg.authToken, url, params, req.headers.get("x-twilio-signature")))
    return new NextResponse("invalid signature", { status: 401 });

  const sb = createAdminClient();
  const empty = new NextResponse("<Response></Response>", { headers: { "Content-Type": "text/xml" } });

  // Delivery status for a message we sent.
  if (params.MessageStatus && !params.Body) {
    const status = twilioStatus(params.MessageStatus);
    if (status && params.MessageSid)
      await applyStatus(sb, { providerId: params.MessageSid }, status, { error: twilioErrorText(params.ErrorCode), payload: params });
    return empty;
  }

  // Incoming text: match it to the latest text we sent to that number.
  const from = params.From;
  if (!from) return empty;
  const { data: m } = await sb.from("messages").select("id, guest_id, event_id").eq("channel", "sms").eq("to_address", from)
    .order("sent_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  if (!m) return empty;
  await applyStatus(sb, { id: m.id }, "replied", { payload: params });

  const parsed = parseReply(params.Body ?? "");
  if (params.OptOutType === "STOP" || parsed === "stop") {
    await sb.from("guests").update({ sms_opt_out: true }).eq("id", m.guest_id);
    return empty; // Twilio sends the carrier-required STOP confirmation itself.
  }
  if (parsed && parsed !== "pending") {
    await setGuestStatusAllSessions(sb, m.guest_id, m.event_id, parsed, "sms");
    const label = parsed === "yes" ? "Yes, attending" : parsed === "no" ? "No, can't make it" : "Maybe";
    return new NextResponse(`<Response><Message>Thank you! We saved your RSVP: ${label}.</Message></Response>`, { headers: { "Content-Type": "text/xml" } });
  }
  return empty;
}
