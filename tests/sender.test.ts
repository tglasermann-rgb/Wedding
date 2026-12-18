import { describe, expect, it } from "vitest";
import { senderProvider } from "@/lib/messaging/sender";

function capture() {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ success: true, emailId: "e1" }), { status: 200 });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

const msg = { to: "g@x.com", subject: "Hi", html: "<a href='https://celebrate.host/api/t/c/1'>Open</a>" };

describe("senderProvider", () => {
  it("sends template-less by default", async () => {
    const { calls, fetchImpl } = capture();
    const r = await senderProvider({ apiKey: "k", fromEmail: "a@b.com", fromName: "A", fetchImpl }).send(msg);
    expect(r.ok).toBe(true);
    expect(calls[0].url).toBe("https://api.sender.net/v2/message/send");
    expect(calls[0].body.from).toEqual({ email: "a@b.com", name: "A" });
  });
  it("sends through the transactional campaign (click tracking off) when configured", async () => {
    const { calls, fetchImpl } = capture();
    const r = await senderProvider({ apiKey: "k", fromEmail: "a@b.com", fromName: "A", transactionalId: "ep2W4y", fetchImpl }).send(msg);
    expect(r.ok).toBe(true);
    expect(calls[0].url).toBe("https://api.sender.net/v2/message/ep2W4y/send");
    expect(calls[0].body.from).toBeUndefined();
    expect(calls[0].body.html).toBe(msg.html);
    expect(calls[0].body.to).toEqual({ email: "g@x.com", name: "" });
  });
});
