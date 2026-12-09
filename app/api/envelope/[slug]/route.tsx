import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { ENVELOPES, envelopeWords, resolveInvitation, SEALS } from "@/lib/invitation";
import type { EventRow } from "@/lib/types";

const W = 1200, H = 800, EW = 1000, EH = 690;

/** Google Fonts serves TTF when asked without a browser user agent; `text` subsets it to the glyphs we draw. */
async function font(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return src ? await (await fetch(src)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

function envelopeSvg(paper: string, shade: string, wax: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${EW}" height="${EH}" viewBox="0 0 ${EW} ${EH}">
<defs>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${paper}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".25"/><stop offset=".7" stop-color="${paper}" stop-opacity="0"/></linearGradient>
<radialGradient id="w" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".45"/><stop offset=".35" stop-color="${wax}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${EW}" height="${EH}" rx="10" fill="${shade}"/>
<path d="M0 0 L500 386 L1000 0 L1000 ${EH} L0 ${EH} Z" fill="url(#p)"/>
<path d="M0 ${EH} L470 360 M1000 ${EH} L530 360" stroke="#000" stroke-opacity=".08" stroke-width="2"/>
<path d="M0 6 L500 430 L1000 6 Z" fill="#000" fill-opacity=".10"/>
<path d="M0 0 L1000 0 L500 414 Z" fill="${paper}"/>
<path d="M0 0 L1000 0 L500 414 Z" fill="url(#f)"/>
<circle cx="500" cy="414" r="92" fill="#000" fill-opacity=".22"/>
<circle cx="500" cy="408" r="90" fill="${wax}"/>
<circle cx="500" cy="408" r="90" fill="url(#w)"/>
<circle cx="500" cy="408" r="70" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3"/>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** The sealed envelope with the guest's name: used in invitation emails and as the link preview on WhatsApp. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const token = new URL(req.url).searchParams.get("i");
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("id,type,hosts,title").eq("slug", slug).neq("status", "archived").maybeSingle<Pick<EventRow, "id" | "type" | "hosts" | "title">>();
  if (!event) return new Response("Not found", { status: 404 });
  const [{ data: site }, hh] = await Promise.all([
    sb.from("event_sites").select("invitation").eq("event_id", event.id).maybeSingle(),
    token ? sb.from("households").select("name").eq("event_id", event.id).eq("token", token).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const inv = resolveInvitation(site?.invitation, event);
  const env = ENVELOPES[inv.envelope];
  const name = envelopeWords(inv.envelopeText, (hh.data as { name: string } | null)?.name ?? null);
  const script = await font("Pinyon+Script", name + inv.initials);
  const dark = inv.envelope === "midnight" || inv.envelope === "black";

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", alignItems: "center", justifyContent: "center", background: dark ? "#2a2c33" : "#efe9e0" }}>
        <div style={{ position: "relative", width: EW, height: EH, display: "flex", boxShadow: "0 30px 60px rgba(0,0,0,.28)", borderRadius: 10 }}>
          { }
          <img src={envelopeSvg(env.paper, env.shade, SEALS[inv.seal].wax)} width={EW} height={EH} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
          <div style={{ position: "absolute", left: 410, top: 318, width: 180, height: 180, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.85)", fontSize: inv.initials.length > 2 ? 50 : 64, fontFamily: "Script" }}>
            {inv.initials}
          </div>
          <div style={{ position: "absolute", left: 60, right: 60, bottom: 70, display: "flex", justifyContent: "center", color: env.ink, fontSize: name.length > 26 ? 60 : 80, fontFamily: "Script" }}>
            {name}
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: script ? [{ name: "Script", data: script, style: "normal", weight: 400 }] : undefined,
      headers: { "Cache-Control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
