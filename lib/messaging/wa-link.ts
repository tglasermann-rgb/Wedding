/** Helpers for "send from my own WhatsApp" (wa.me click-to-chat links). */

/** Normalize a stored phone to the digits wa.me expects. `international` is false when no country code is evident. */
export function waNumber(phone: string): { digits: string; international: boolean } | null {
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  let international = trimmed.startsWith("+");
  if (digits.startsWith("00")) { digits = digits.slice(2); international = true; }
  if (digits.length < 7 || digits.length > 15) return null;
  // Numbers written without + but with 11+ digits almost always include a country code.
  if (!international && digits.length >= 11) international = true;
  return { digits, international };
}

export function waLink(digits: string, text: string) {
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens the chat straight in WhatsApp Web, skipping the wa.me "Open app / Continue to WhatsApp Web" page
 * (which also turned emoji such as 💌 into "�").
 */
export function waWebLink(digits: string, text: string) {
  return `https://web.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(text)}`;
}

/** Opens the chat straight in the installed WhatsApp app (desktop or phone). */
export function waAppLink(digits: string, text: string) {
  return `whatsapp://send?phone=${digits}&text=${encodeURIComponent(text)}`;
}
