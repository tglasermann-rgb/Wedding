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

/**
 * The host's words as shown under the envelope. Links are dropped (the envelope and the button are the link),
 * and so is a line left with only its label, like "Open your invitation:".
 */
export function envelopeMessageText(message: string) {
  return message
    .split("\n")
    .flatMap((line) => {
      if (!/https?:\/\//.test(line)) return [line];
      const rest = line.replace(/https?:\/\/\S+/g, "").replace(/[ \t]+/g, " ").trim();
      return rest === "" || /[:：\-–—→👉]\s*$/u.test(rest) ? [] : [rest];
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Invitation email: the sealed envelope with the guest's name, linking to the animated invitation page. */
export function buildEnvelopeEmailHtml(opts: {
  hosts: string; envelopeUrl: string; inviteUrl: string; dateText: string; venue: string; message: string;
  bg: string; fg: string; accent: string; onAccent: string;
  trackClick: (url: string) => string; pixelUrl: string; unsubscribeUrl?: string;
}) {
  const link = esc(opts.trackClick(opts.inviteUrl));
  const text = envelopeMessageText(opts.message);
  const msg = text
    ? `<p style="margin:28px 0 0;font-size:15px;line-height:1.6;color:${opts.fg};opacity:.85">${esc(text).replace(/\n/g, "<br>")}</p>`
    : "";
  const details = [opts.dateText, opts.venue].filter(Boolean).map(esc).join(" &middot; ");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:${opts.bg};font-family:Georgia,'Times New Roman',serif;color:${opts.fg}">
<table width="100%" cellpadding="0" cellspacing="0" style="background:${opts.bg}"><tr><td align="center" style="padding:36px 16px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%"><tr><td align="center">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:.3em;text-transform:uppercase;color:${opts.fg};opacity:.6">You're invited</p>
<p style="margin:0 0 26px;font-size:26px;color:${opts.fg}">${esc(opts.hosts)}</p>
<a href="${link}" style="display:block;text-decoration:none"><img src="${esc(opts.envelopeUrl)}" width="600" alt="Open your invitation from ${esc(opts.hosts)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:8px"></a>
<p style="margin:30px 0 0"><a href="${link}" style="display:inline-block;background:${opts.accent};color:${opts.onAccent};padding:15px 36px;border-radius:999px;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-weight:600;letter-spacing:.06em">Open your invitation</a></p>
${details ? `<p style="margin:22px 0 0;font-size:15px;color:${opts.fg};opacity:.8">${details}</p>` : ""}
${msg}
<p style="margin:26px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:${opts.fg};opacity:.75">If the button doesn't work, open this link:<br><a href="${link}" style="color:${opts.fg};text-decoration:underline;word-break:break-all">${esc(opts.inviteUrl)}</a></p>
</td></tr></table>
<p style="margin:36px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:${opts.fg};opacity:.55">${esc(opts.hosts)} added you to their guest list and sent you this invitation. Just reply to this email to write to them.</p>
<p style="margin:10px 0 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:${opts.fg};opacity:.55">Sent with <span style="font-weight:600">celebra<span style="color:#f29e38">te</span></span>${opts.unsubscribeUrl ? ` · <a href="${esc(opts.unsubscribeUrl)}" style="color:${opts.fg};text-decoration:underline">Unsubscribe</a>` : ""}</p>
</td></tr></table><img src="${esc(opts.pixelUrl)}" width="1" height="1" alt="" style="display:none"></body></html>`;
}

/**
 * Plain-text part of an invitation email. It carries the same words and link as the HTML: a text part without
 * the link (or very different from the HTML) is one of the signals spam filters weigh.
 */
export function emailPlainText(p: { heading: string; hosts: string; details: string; message: string; linkLabel: string; link: string; unsubscribeUrl: string }) {
  const message = p.message.trim();
  return [
    p.heading,
    p.details,
    message,
    message.includes(p.link) ? "" : `${p.linkLabel}: ${p.link}`,
    `${p.hosts} added you to their guest list. Reply to this email to write to them.`,
    p.unsubscribeUrl ? `—\nUnsubscribe: ${p.unsubscribeUrl}` : "",
  ].filter(Boolean).join("\n\n");
}
