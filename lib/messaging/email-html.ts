const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Colors for an invitation that matches the couple's website. Defaults to the Celebrate look. */
export interface EmailTheme { bg: string; card: string; fg: string; accent: string; onAccent: string; serif?: boolean }

const CELEBRATE: EmailTheme = { bg: "#faf5ef", card: "#ffffff", fg: "#2e1f3a", accent: "#2e1f3a", onAccent: "#faf5ef" };

/** Email apps (Gmail, Outlook) don't render SVG, so an SVG logo is left out of emails. */
export const emailSafeImage = (url: string | null | undefined) => (url && !/\.svg(\?|#|$)/i.test(url) ? url : undefined);

/** Minimal, client-safe HTML email. Links are rewritten through our click tracker. */
export function buildEmailHtml(opts: {
  title: string; bodyText: string; ctaLabel?: string; ctaUrl?: string; trackClick: (url: string) => string; pixelUrl: string; unsubscribeUrl?: string;
  /** The couple's logo (PNG/JPG), shown above the title. */
  logoUrl?: string;
  theme?: EmailTheme;
}) {
  const t = opts.theme ?? CELEBRATE;
  const heading = t.serif ? "Georgia,'Times New Roman',serif" : "'Bricolage Grotesque',Helvetica,Arial,sans-serif";
  const linkify = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${esc(opts.trackClick(u.replace(/&amp;/g, "&")))}" style="color:${t.accent};text-decoration:underline">${u}</a>`);
  const paragraphs = opts.bodyText.split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${linkify(p).replace(/\n/g, "<br>")}</p>`).join("");
  const cta = opts.ctaUrl
    ? `<p style="text-align:center;margin:28px 0"><a href="${esc(opts.trackClick(opts.ctaUrl))}" style="background:${t.accent};color:${t.onAccent};padding:13px 30px;border-radius:999px;text-decoration:none;font-weight:600">${esc(opts.ctaLabel ?? "RSVP now")}</a></p>`
    : "";
  const logo = opts.logoUrl ? `<p style="text-align:center;margin:0 0 20px"><img src="${esc(opts.logoUrl)}" alt="" width="180" style="display:inline-block;width:180px;max-width:60%;height:auto;border:0"></p>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:${t.bg};font-family:Figtree,Helvetica,Arial,sans-serif;color:${t.fg};line-height:1.55">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${t.bg}"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:${t.card};border-radius:12px;padding:32px">
<tr><td>${logo}<h1 style="font-family:${heading};font-weight:${t.serif ? 400 : 700};letter-spacing:${t.serif ? "0.04em" : "-0.02em"};text-align:center;margin:0 0 24px;color:${t.fg}">${esc(opts.title)}</h1>${paragraphs}${cta}</td></tr>
</table>
<p style="margin:20px 0 0;font-size:12px;color:${t.fg};opacity:.6">Sent with <span style="font-weight:600">celebra<span style="color:#f29e38">te</span></span>${opts.unsubscribeUrl ? ` · <a href="${esc(opts.unsubscribeUrl)}" style="color:${t.fg};text-decoration:underline">Unsubscribe</a>` : ""}</p>
</td></tr></table><img src="${esc(opts.pixelUrl)}" width="1" height="1" alt="" style="display:none"></body></html>`;
}
