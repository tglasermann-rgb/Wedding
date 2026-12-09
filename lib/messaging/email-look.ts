import { emailSafeImage, type EmailTheme } from "./email-html";
import { FONTS, resolveStyle } from "@/lib/site/templates";

const lum = (h: string) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
/** Button text: whichever of near-black or white has more contrast on the accent (gold gets dark text). */
const buttonText = (accent: string) => ((lum(accent) + 0.05) / 0.0555 >= 1.05 / (lum(accent) + 0.05) ? "#111111" : "#ffffff");

export type EmailLook = { logoUrl?: string; theme?: EmailTheme };

/** Emails take the couple's logo and colors once they've added a logo to their site. */
export function emailLook(site: { theme_id: string | null; style: unknown } | null, appUrl: string): EmailLook {
  if (!site) return {};
  const s = resolveStyle(site.theme_id, site.style);
  const logoUrl = emailSafeImage(s.logoUrl.startsWith("/") ? appUrl.replace(/\/$/, "") + s.logoUrl : s.logoUrl);
  if (!logoUrl) return {};
  const p = s.palette;
  return {
    logoUrl,
    theme: { bg: p.bg, card: p.muted, fg: p.fg, accent: p.accent, onAccent: buttonText(p.accent), serif: FONTS[s.headingFont].kind !== "sans" },
  };
}
