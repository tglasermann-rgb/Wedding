import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { saleNotice } = await import("@/lib/billing/provision");

const sale = {
  eventId: "e1", slug: "niki-tom", hosts: "Niki & <Tom>", email: "niki@example.com", plan: "complete" as const,
  eventDate: "2027-04-01", amount: 14900, currency: "usd", welcomeError: null,
};

describe("sale notice", () => {
  it("names the buyer, plan, amount and website, escaping HTML", () => {
    const m = saleNotice(sale, "https://celebrate.host");
    expect(m.subject).toBe("New Celebrate sale: Niki & <Tom> (Complete)");
    expect(m.html).toContain("Niki &amp; &lt;Tom&gt;");
    expect(m.html).not.toContain("<Tom>");
    expect(m.text).toContain("Paid now: $149");
    expect(m.text).toContain("Website: celebrate.host/niki-tom");
    expect(m.text).not.toContain("welcome email");
  });

  it("warns when the buyer's welcome email failed, and handles a free checkout", () => {
    const m = saleNotice({ ...sale, amount: 0, welcomeError: "Sender down" }, "https://celebrate.host");
    expect(m.text).toContain("welcome email to the buyer failed (Sender down)");
    expect(m.text).toContain("Paid now: $0");
  });
});
