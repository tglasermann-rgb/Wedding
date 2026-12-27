import { createAdminClient } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f-]{36}$/i;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function page(title: string, body: string, status = 200) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#faf5ef;font-family:Helvetica,Arial,sans-serif;color:#2e1f3a;padding:16px">
<main style="max-width:420px;width:100%;background:#fff;border-radius:16px;padding:32px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.06)">
<h1 style="font-size:22px;margin:0 0 12px">${esc(title)}</h1>${body}</main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

async function lookup(messageId: string) {
  if (!UUID.test(messageId)) return null;
  const sb = createAdminClient();
  const { data } = await sb
    .from("messages")
    .select("guest_id,channel,event:events(title,hosts)")
    .eq("id", messageId)
    .maybeSingle<{ guest_id: string; channel: "email" | "whatsapp" | "sms"; event: { title: string; hosts: string | null } | null }>();
  return data ? { sb, ...data } : null;
}

/** Shows a confirm button: link scanners prefetch GETs, so only a POST unsubscribes. */
export async function GET(_: Request, { params }: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await params;
  const m = await lookup(messageId);
  if (!m) return page("Link not valid", `<p style="color:#7b6c7e">This unsubscribe link is invalid or has expired.</p>`, 404);
  const who = m.event?.hosts || m.event?.title || "this event";
  return page(
    "Unsubscribe?",
    `<p style="color:#5b4d5e;margin:0 0 24px">You won't get any more emails from <b>${esc(who)}</b> about this event.</p>
<form method="post"><button style="background:#2e1f3a;color:#faf5ef;border:0;border-radius:999px;padding:12px 28px;font-size:15px;font-weight:600;cursor:pointer">Unsubscribe</button></form>`,
  );
}

/** Handles both the confirm button and RFC 8058 one-click unsubscribe from mail clients. */
export async function POST(_: Request, { params }: { params: Promise<{ messageId: string }> }) {
  const { messageId } = await params;
  const m = await lookup(messageId);
  if (!m) return page("Link not valid", `<p style="color:#7b6c7e">This unsubscribe link is invalid or has expired.</p>`, 404);
  const col = m.channel === "whatsapp" ? "whatsapp_opt_out" : m.channel === "sms" ? "sms_opt_out" : "email_opt_out";
  await m.sb.from("guests").update({ [col]: true }).eq("id", m.guest_id);
  return page("You're unsubscribed", `<p style="color:#5b4d5e;margin:0">You won't receive more emails about this event.</p>`);
}
