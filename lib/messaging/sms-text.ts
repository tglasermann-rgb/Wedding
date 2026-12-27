/** Text-message helpers safe to use in the browser (the composer) and on the server. */

/** Appended to every text: carriers expect opt-out instructions, and Twilio handles STOP itself. */
export const SMS_OPT_OUT = "Reply STOP to opt out.";

export function smsBody(text: string) {
  const t = text.trim();
  return /\bSTOP\b/.test(t) ? t : `${t}\n\n${SMS_OPT_OUT}`;
}

/** Numbers a US/Canada Twilio number can text: +1 followed by 10 digits. Returns E.164 or null. */
export function smsNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+") || digits.length === 11) return /^1[2-9]\d{9}$/.test(digits) ? `+${digits}` : null;
  // Ten digits with no country code: assume US/Canada.
  return /^[2-9]\d{9}$/.test(digits) ? `+1${digits}` : null;
}

// Characters of the GSM-7 alphabet; anything else (emoji, curly quotes, accents like á) makes the text UCS-2.
const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€";

/** How many billed SMS segments a text takes (each segment is charged as one message). */
export function smsSegments(text: string): { segments: number; chars: number; unicode: boolean } {
  const chars = [...text];
  const unicode = chars.some((c) => !GSM.includes(c) && !GSM_EXT.includes(c));
  if (unicode) {
    const units = text.length; // UTF-16 code units
    return { segments: units <= 70 ? 1 : Math.ceil(units / 67), chars: units, unicode };
  }
  const len = chars.reduce((n, c) => n + (GSM_EXT.includes(c) ? 2 : 1), 0);
  return { segments: len <= 160 ? 1 : Math.ceil(len / 153), chars: len, unicode };
}

/**
 * Words shown next to the guest's "text me" checkbox on the RSVP page (carrier/Twilio web-form opt-in:
 * who sends, what and how often, rates, HELP, STOP, links to Terms and Privacy).
 */
export function smsConsentText(hosts: string) {
  return `I agree to receive text messages from Celebrate on behalf of ${hosts} about their event: the invitation, reminders and updates (about 2 to 5 messages). Message frequency varies. Message and data rates may apply. Reply HELP for help, STOP to opt out at any time. Agreeing is not required to attend.`;
}
