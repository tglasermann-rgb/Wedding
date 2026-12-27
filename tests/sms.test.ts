import { describe, expect, it, vi } from "vitest";
import { sendSms, smsBody, smsNumber, smsSegments, twilioErrorText, twilioSignature, twilioStatus, verifyTwilioSignature } from "@/lib/messaging/sms";
import { contactFor, resolveAudience } from "@/lib/messaging/audience";

describe("sms helpers", () => {
  it("keeps only US/Canada numbers", () => {
    expect(smsNumber("+1 (305) 555-0123")).toBe("+13055550123");
    expect(smsNumber("3055550123")).toBe("+13055550123");
    expect(smsNumber("13055550123")).toBe("+13055550123");
    expect(smsNumber("+972 54 123 4567")).toBeNull();
    expect(smsNumber("+58 412 1234567")).toBeNull();
    expect(smsNumber("")).toBeNull();
  });
  it("adds the opt-out line once", () => {
    expect(smsBody("Hi")).toBe("Hi\nReply STOP to opt out.");
    expect(smsBody("Hi. Reply STOP to stop")).toBe("Hi. Reply STOP to stop");
  });
  it("counts billed segments", () => {
    expect(smsSegments("a".repeat(160))).toMatchObject({ segments: 1, unicode: false });
    expect(smsSegments("a".repeat(161))).toMatchObject({ segments: 2 });
    expect(smsSegments("Nicole & Tom 💌")).toMatchObject({ segments: 1, unicode: true });
    expect(smsSegments("💌" + "a".repeat(70))).toMatchObject({ segments: 2, unicode: true });
  });
  it("maps statuses and errors", () => {
    expect(twilioStatus("delivered")).toBe("delivered");
    expect(twilioStatus("undelivered")).toBe("failed");
    expect(twilioStatus("queued")).toBeNull();
    expect(twilioErrorText("30032")).toMatch(/not verified/);
    expect(twilioErrorText("99999")).toBe("Twilio error 99999");
  });
});

describe("twilio signature", () => {
  // Example from Twilio's webhook security docs.
  const token = "12345";
  const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
  const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" };
  it("matches Twilio's documented example", () => {
    expect(twilioSignature(token, url, params)).toBe("0/KCTR6DLpKmkAf8muzZqo1nDgQ=");
    expect(verifyTwilioSignature(token, url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ=")).toBe(true);
    expect(verifyTwilioSignature(token, url, { ...params, Digits: "9" }, "0/KCTR6DLpKmkAf8muzZqo1nDgQ=")).toBe(false);
    expect(verifyTwilioSignature(token, url, params, null)).toBe(false);
  });
});

describe("sendSms", () => {
  it("posts form data with basic auth and the messaging service", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ sid: "SM1" }), { status: 201 }));
    const r = await sendSms({ accountSid: "AC1", authToken: "tok", messagingServiceSid: "MG1", fetchImpl }, { to: "+13055550123", body: "Hi", statusCallback: "https://x/cb" });
    expect(r).toEqual({ ok: true, providerId: "SM1" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("AC1:tok").toString("base64")}`);
    const form = new URLSearchParams(String(init.body));
    expect(Object.fromEntries(form)).toEqual({ To: "+13055550123", Body: "Hi", MessagingServiceSid: "MG1", StatusCallback: "https://x/cb" });
  });
  it("reports errors, retrying only rate limits and outages", async () => {
    const bad = vi.fn(async () => new Response(JSON.stringify({ code: 21211, message: "Invalid 'To' Phone Number" }), { status: 400 }));
    expect(await sendSms({ accountSid: "AC1", authToken: "t", from: "+18005551212", fetchImpl: bad }, { to: "+1", body: "x" }))
      .toEqual({ ok: false, error: "Invalid 'To' Phone Number (Twilio 21211)", retryable: false });
    const slow = vi.fn(async () => new Response("{}", { status: 429 }));
    const r = await sendSms({ accountSid: "AC1", authToken: "t", from: "+18005551212", fetchImpl: slow }, { to: "+1", body: "x" });
    expect(r.retryable).toBe(true);
    expect(r.error).toMatch(/HTTP 429/);
  });
});

describe("sms audience", () => {
  const g = (o: Record<string, unknown>) => ({ id: "g", household_id: "h", email: null, phone: "+13055550123", email_opt_out: false, whatsapp_opt_out: false, sms_opt_out: false, is_child: false, rsvps: [], invited: [], household: { side: null, tags: [] }, ...o }) as never;
  it("uses +1 phones and respects SMS opt-out", () => {
    expect(contactFor(g({}), "sms")).toBe("+13055550123");
    expect(contactFor(g({ sms_opt_out: true }), "sms")).toBeNull();
    expect(contactFor(g({ phone: "+972541234567" }), "sms")).toBeNull();
    const r = resolveAudience([g({}), g({ id: "g2", household_id: "h2", phone: "+972541234567" })], {}, "sms");
    expect(r.recipients.map((x) => x.to)).toEqual(["+13055550123"]);
    expect(r.skippedNoContact).toHaveLength(1);
  });
});

describe("sms consent wording", () => {
  it("names sender, frequency, rates, HELP and STOP", async () => {
    const { smsConsentText } = await import("@/lib/messaging/sms-text");
    const t = smsConsentText("Nicole & Tom");
    for (const w of ["Celebrate", "Nicole & Tom", "2 to 5", "Message and data rates may apply", "HELP", "STOP", "not required"]) expect(t).toContain(w);
  });
});

describe("one-SMS texts", () => {
  it("makes text plain: no emoji, plain quotes, dashes and accents", async () => {
    const { smsSafe } = await import("@/lib/messaging/sms-text");
    expect(smsSafe("You’re invited 💌 — April 1 – 3! Mónica & José…")).toBe("You're invited - April 1 - 3! Monica & José...");
    expect(smsSegments(smsBody("Dear Martín 💛 you’re invited")).unicode).toBe(false);
  });
  it("every SMS preset fits one SMS for Nicole & Tom with short links", async () => {
    const { SMS_PRESETS, SMS_LIMIT, smsLinks } = await import("@/lib/messaging/sms-text");
    const { renderTemplate } = await import("@/lib/messaging/render-template");
    const vars = { hosts: "Nicole & Tom", event_date: "April 1 – 3, 2027", household: "The Very Long Family Name Household", ...smsLinks("https://celebrate.host", "7b33047a10d4b05ffbfc4401") };
    for (const [id, t] of Object.entries(SMS_PRESETS)) {
      const text = smsBody(renderTemplate(t, vars));
      expect(text.length, id).toBeLessThanOrEqual(SMS_LIMIT);
      expect(smsSegments(text).segments, id).toBe(1);
    }
    expect(smsBody(renderTemplate(SMS_PRESETS.invite, vars))).toBe(
      "Nicole & Tom invite you to celebrate with them, April 1 - 3, 2027! Your invitation: https://celebrate.host/i/7b33047a10d4b05ffbfc4401\nReply STOP to opt out.");
  });
});

describe("From my iPhone (Messages app links)", () => {
  it("fills in the number and the text, iPhone/Mac style and Android style", async () => {
    const { smsAppLink } = await import("@/lib/messaging/sms-text");
    expect(smsAppLink("+13055551234", "Hi & welcome: https://celebrate.host/i/abc")).toBe(
      "sms:+13055551234&body=Hi%20%26%20welcome%3A%20https%3A%2F%2Fcelebrate.host%2Fi%2Fabc");
    expect(smsAppLink("+13055551234", "Hi", true)).toBe("sms:+13055551234?body=Hi");
  });
  it("splits a shared list into stable parts that cover everyone once", async () => {
    const { listPart } = await import("@/lib/messaging/sms-text");
    const ids = Array.from({ length: 120 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`);
    for (const of of [1, 2, 3, 5]) {
      const parts = ids.map((id) => listPart(id, of));
      expect(parts.every((p) => p >= 1 && p <= of)).toBe(true);
      expect(new Set(parts).size).toBe(of);
      expect(ids.map((id) => listPart(id, of))).toEqual(parts);
    }
  });
});
