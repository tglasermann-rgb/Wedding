import { ImageResponse } from "next/og";
import { createAdminClient } from "@/lib/supabase/admin";
import { envelopeLayout, envelopePaper, envelopeWords, resolveInvitation, sealWax, type ResolvedInvitation } from "@/lib/invitation";
import { SEAL_PATHS, stampSvg } from "@/lib/invitation-art";
import { siteLogo } from "@/lib/invitation-data";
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

/**
 * The couple's logo turned into a wax impression: a dark copy (the pressed-in shape) and a light copy
 * (the highlight on its lower edge), as PNG data URIs. Uses the logo's transparency, so PNG/SVG logos work best.
 */
let lastLogoError = "";
async function logoImpression(url: string): Promise<{ dark: string; light: string } | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok || !/^image\//.test(r.headers.get("content-type") ?? "")) { lastLogoError = `fetch ${r.status}`; return null; }
    const input = Buffer.from(await r.arrayBuffer());
    if (input.length > 5_000_000) return null;
    const sharp = (await import("sharp")).default;
    const { data, info } = await sharp(input, { density: 300 })
      .resize(240, 240, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const tint = async (v: number, a: number) => {
      const out = Buffer.alloc(data.length);
      for (let i = 0; i < data.length; i += 4) { out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = Math.round(data[i + 3] * a); }
      const png = await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
      return `data:image/png;base64,${png.toString("base64")}`;
    };
    return { dark: await tint(0, 0.55), light: await tint(255, 0.3) };
  } catch (e) {
    lastLogoError = String((e as Error)?.message ?? e).slice(0, 180).replace(/[^\x20-\x7e]/g, "");
    return null;
  }
}

function envelopeSvg(paper: string, shade: string, wax: string, mark: ResolvedInvitation["sealMark"]) {

  const shape = mark === "heart" || mark === "floral" || mark === "star"
    ? `<path transform="translate(447 355) scale(1.06)" d="${SEAL_PATHS[mark]}" fill="#000" fill-opacity=".28"/><path transform="translate(447 357) scale(1.06)" d="${SEAL_PATHS[mark]}" fill="#fff" fill-opacity=".14"/>`
    : "";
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
${shape}
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** The sealed envelope with the guest's name: used in invitation emails and as the link preview on WhatsApp. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const search = new URL(req.url).searchParams;
  const token = search.get("i");
  // Emails ask for no backdrop (transparent PNG), so the envelope sits on the email's background in light and dark mode.
  const clear = search.get("bg") === "none";
  // Without a backdrop there is no frame to fill: keep just enough room for the shadow, so the envelope is bigger on phones.
  const w = clear ? EW + 80 : W, h = clear ? EH + 90 : H;
  const sb = createAdminClient();
  const { data: event } = await sb.from("events").select("id,type,hosts,title").eq("slug", slug).neq("status", "archived").maybeSingle<Pick<EventRow, "id" | "type" | "hosts" | "title">>();
  if (!event) return new Response("Not found", { status: 404 });
  const [{ data: site }, hh] = await Promise.all([
    sb.from("event_sites").select("invitation,style").eq("event_id", event.id).maybeSingle(),
    token ? sb.from("households").select("name").eq("event_id", event.id).eq("token", token).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const inv = resolveInvitation(site?.invitation, event, siteLogo(site?.style));
  const env = envelopePaper(inv);
  const name = envelopeWords(inv.envelopeText, (hh.data as { name: string } | null)?.name ?? null);
  const layout = envelopeLayout(name);
  const script = await font(inv.envelopeFont.replace(/ /g, "+"), name + inv.initials);
  const logo = inv.sealMark === "logo" && inv.sealImageUrl ? await logoImpression(inv.sealImageUrl) : null;
  const stamp = stampSvg(inv.stamp, inv.accentColor);
  const dark = env.dark;

  return new ImageResponse(
    (
      <div style={{ width: w, height: h, display: "flex", alignItems: "center", justifyContent: clear ? "flex-start" : "center", flexDirection: "column", paddingTop: clear ? 30 : 0, ...(clear ? {} : { background: dark ? "#2a2c33" : "#efe9e0" }) }}>
        <div style={{ position: "relative", width: EW, height: EH, display: "flex", boxShadow: clear ? "0 24px 48px rgba(0,0,0,.22)" : "0 30px 60px rgba(0,0,0,.28)", borderRadius: 10 }}>
          { }
          <img src={envelopeSvg(env.paper, env.shade, sealWax(inv), inv.sealMark)} width={EW} height={EH} alt="" style={{ position: "absolute", top: 0, left: 0 }} />
          {logo ? (
            <div style={{ position: "absolute", left: 440, top: 348, width: 120, height: 123, display: "flex" }}>
              <img src={logo.light} width={120} height={120} alt="" style={{ position: "absolute", left: 0, top: 3 }} />
              <img src={logo.dark} width={120} height={120} alt="" style={{ position: "absolute", left: 0, top: 0 }} />
            </div>
          ) : inv.sealMark === "initials" || (inv.sealMark === "logo" && !logo) ? (
            <div style={{ position: "absolute", left: 410, top: 318, width: 180, height: 180, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.85)", fontSize: inv.initials.length > 2 ? 50 : 64, fontFamily: "Script" }}>
              {inv.initials}
            </div>
          ) : null}
          {stamp && (
            <img src={`data:image/svg+xml;base64,${Buffer.from(stamp.replace(/'/g, '"')).toString("base64")}`} width={96} height={115} alt="" style={{ position: "absolute", right: 46, bottom: 40, transform: "rotate(4deg)" }} />
          )}
          {/* Between the seal (its edge is at y≈500) and the bottom edge, centered; long names go on two lines. */}
          <div style={{ position: "absolute", left: 60, right: 60, top: 512, bottom: 28, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: env.ink, fontSize: Math.round(80 * layout.scale), lineHeight: 1.12, fontFamily: "Script", textAlign: "center" }}>
            {layout.lines.map((l, i) => <div key={i} style={{ display: "flex" }}>{l}</div>)}
          </div>
        </div>
      </div>
    ),
    {
      width: w,
      height: h,
      fonts: script ? [{ name: "Script", data: script, style: "normal", weight: 400 }] : undefined,
      headers: { "X-Seal-Logo": inv.sealMark !== "logo" ? "off" : logo ? "ok" : lastLogoError || "none", "Cache-Control": "public, max-age=600, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
