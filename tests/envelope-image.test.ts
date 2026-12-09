import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// A tiny stand-in for the Supabase admin client: every query resolves to the row we give it.
vi.mock("@/lib/supabase/admin", () => {
  const rows: Record<string, unknown> = {
    events: { id: "e1", type: "wedding", hosts: "Niki & Tom", title: "Niki & Tom" },
    event_sites: { invitation: null, style: null },
    households: null,
  };
  const query = (table: string) => {
    const q = { select: () => q, eq: () => q, neq: () => q, maybeSingle: async () => ({ data: rows[table] ?? null }) };
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});
vi.stubGlobal("fetch", async () => new Response("offline", { status: 503 }));

const corner = async (url: string) => {
  const { GET } = await import("@/app/api/envelope/[slug]/route");
  const res = await GET(new Request(url), { params: Promise.resolve({ slug: "niki-tom" }) });
  const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { alpha: data[3], channels: info.channels };
};

describe("envelope image", () => {
  it("has a backdrop for link previews", async () => {
    expect((await corner("http://x/api/envelope/niki-tom")).alpha).toBe(255);
  }, 30_000);

  it("is transparent around the envelope in emails, so it matches the email in light and dark mode", async () => {
    expect((await corner("http://x/api/envelope/niki-tom?bg=none")).alpha).toBe(0);
  }, 30_000);
});
