import { createHmac, timingSafeEqual } from "node:crypto";
import type { MessageStatus } from "../types";
import type { SendResult } from "./email-provider";
export { SMS_OPT_OUT, smsBody, smsNumber, smsSafe, smsSegments } from "./sms-text";

/**
 * Text messages (SMS) through Twilio's Programmable Messaging REST API.
 * Configure TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN and either TWILIO_MESSAGING_SERVICE_SID (preferred) or
 * TWILIO_FROM_NUMBER. US/Canada numbers must be toll-free verified or 10DLC registered before carriers deliver.
 */
export interface SmsConfig {
  accountSid: string;
  authToken: string;
  messagingServiceSid?: string;
  from?: string;
  fetchImpl?: typeof fetch;
}

export async function sendSms(cfg: SmsConfig, m: { to: string; body: string; statusCallback?: string }): Promise<SendResult> {
  const f = cfg.fetchImpl ?? fetch;
  const form = new URLSearchParams({ To: m.to, Body: m.body });
  if (cfg.messagingServiceSid) form.set("MessagingServiceSid", cfg.messagingServiceSid);
  else if (cfg.from) form.set("From", cfg.from);
  if (m.statusCallback) form.set("StatusCallback", m.statusCallback);
  try {
    const res = await f(`https://api.twilio.com/2010-04-01/Accounts/${cfg.accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    const data = (await res.json().catch(() => ({}))) as { sid?: string; message?: string; code?: number };
    if (!res.ok) {
      const error = `${data.message ?? `HTTP ${res.status}`}${data.code ? ` (Twilio ${data.code})` : ""}${res.status === 429 ? " HTTP 429" : ""}`;
      return { ok: false, error, retryable: res.status === 429 || res.status >= 500 };
    }
    return { ok: true, providerId: data.sid };
  } catch (e) {
    return { ok: false, error: (e as Error).message, retryable: true };
  }
}

/**
 * Twilio's X-Twilio-Signature: base64 HMAC-SHA1 (auth token) of the full URL followed by every POST
 * parameter name and value, sorted by name.
 */
export function twilioSignature(authToken: string, url: string, params: Record<string, string>) {
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function verifyTwilioSignature(authToken: string, url: string, params: Record<string, string>, header: string | null) {
  if (!header || !authToken) return false;
  const a = Buffer.from(header), b = Buffer.from(twilioSignature(authToken, url, params));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Maps a Twilio MessageStatus callback to ours; null for in-between states we don't track. */
export function twilioStatus(s: string | undefined): MessageStatus | null {
  switch (s) {
    case "sent": return "sent";
    case "delivered": return "delivered";
    case "read": return "read";
    case "undelivered":
    case "failed": return "failed";
    default: return null;
  }
}

/** Common Twilio error codes, in plain words for the message log. */
export function twilioErrorText(code: string | undefined): string | undefined {
  if (!code) return undefined;
  const known: Record<string, string> = {
    "21610": "This person replied STOP, so texts to them are blocked",
    "21408": "Texting this country isn't enabled in Twilio",
    "21614": "Not a mobile number",
    "30003": "Phone unreachable or off",
    "30005": "Unknown or inactive number",
    "30006": "Landline or unreachable carrier",
    "30007": "Blocked by the carrier as spam",
    "30032": "Toll-free number not verified yet",
    "30034": "Number not registered for US texting (10DLC) yet",
  };
  return known[code] ? `${known[code]} (Twilio ${code})` : `Twilio error ${code}`;
}
