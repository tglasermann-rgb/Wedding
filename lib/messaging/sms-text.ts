/** Text-message helpers safe to use in the browser (the composer) and on the server. */

/** Added to every text: carriers expect opt-out instructions, and Twilio handles STOP itself. */
export const SMS_OPT_OUT = "Reply STOP to opt out.";
/** One billed SMS: 160 plain (GSM-7) characters. The composer keeps every guest's text within it. */
export const SMS_LIMIT = 160;

// Characters of the GSM-7 alphabet; anything else (emoji, curly quotes, á) makes the text UCS-2 (70 per SMS).
const GSM = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€";
const SWAP: Record<string, string> = {
  "‘": "'", "’": "'", "‚": "'", "′": "'", "“": '"', "”": '"', "„": '"', "″": '"',
  "–": "-", "—": "-", "‐": "-", "‑": "-", "−": "-", "…": "...", "\u00a0": " ", "\u2009": " ", "\u202f": " ", "•": "-", "·": "-",
};

/**
 * Plain-SMS version of a text: curly quotes, dashes and accents become their plain forms (á → a),
 * emoji and other symbols are dropped, so the text is billed at 160 characters per SMS.
 */
export function smsSafe(text: string): string {
  let out = "";
  for (const c of text.normalize("NFC")) {
    if (GSM.includes(c) || GSM_EXT.includes(c)) { out += c; continue; }
    if (SWAP[c] !== undefined) { out += SWAP[c]; continue; }
    const base = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (base && [...base].every((b) => GSM.includes(b))) out += base;
    // anything else (emoji, variation selectors, symbols) is dropped
  }
  return out.replace(/[ \t]{2,}/g, " ").replace(/ +\n/g, "\n");
}

/** The text exactly as the guest gets it: plain characters plus the opt-out line. */
export function smsBody(text: string) {
  const t = smsSafe(text).trim();
  return /\bSTOP\b/.test(t) ? t : `${t}\n${SMS_OPT_OUT}`;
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

/** Short links used in texts (each character counts): /i/<token> opens the invitation, /r/<token> the RSVP page. */
export function smsLinks(appUrl: string, token: string | null | undefined) {
  return token ? { invite_link: `${appUrl}/i/${token}`, rsvp_link: `${appUrl}/r/${token}` } : {};
}

/** Short words for texts, one per composer moment: they fit one SMS with the links and the opt-out line. */
export const SMS_PRESETS: Record<string, string> = {
  save: "{{hosts}}: save the date! {{event_date}}. Invitation to follow: {{invite_link}}",
  invite: "{{hosts}} invite you to celebrate with them, {{event_date}}! Your invitation: {{invite_link}}",
  reminder: "{{hosts}}: a friendly reminder to RSVP for {{event_date}}: {{rsvp_link}}",
  details: "{{hosts}}: see you {{event_date}}! Schedule, directions and your pass: {{rsvp_link}}",
  thanks: "{{hosts}}: thank you for celebrating with us. It meant the world to us!",
};

/**
 * Words shown next to the guest's "text me" checkbox on the RSVP page (carrier/Twilio web-form opt-in:
 * who sends, what and how often, rates, HELP, STOP, links to Terms and Privacy).
 */
export function smsConsentText(hosts: string) {
  return `I agree to receive text messages from Celebrate on behalf of ${hosts} about their event: the invitation, reminders and updates (about 2 to 5 messages). Message frequency varies. Message and data rates may apply. Reply HELP for help, STOP to opt out at any time. Agreeing is not required to attend.`;
}

/**
 * Opens the phone's own Messages app (iPhone, Mac, Android) with the number and text filled in, so the host
 * sends it from their own number. iPhone and Mac read `&body=`; Android reads `?body=`.
 */
export function smsAppLink(e164: string, text: string, android = false) {
  return `sms:${e164}${android ? "?" : "&"}body=${encodeURIComponent(text)}`;
}

/**
 * Which part of a shared list an invitation belongs to, when several people split the sending:
 * the same invitation always lands in the same part, even if the list changes as guests reply.
 */
export function listPart(id: string, parts: number) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h % Math.max(1, parts)) + 1;
}
