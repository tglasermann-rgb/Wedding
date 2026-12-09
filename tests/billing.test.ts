import Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { eventStatusFor, formatMonthly, isReservedSlug, parseCheckoutDetails, planForPrice, PLANS, slugCandidates, slugify } from "@/lib/billing/plans";

const form = { plan: "complete", type: "wedding", hosts: "Niki & Tom", email: " Niki@Example.com ", slug: "niki-tom", event_date: "2027-04-01" };

describe("plans", () => {
  it("maps a Stripe price to its plan", () => {
    const ids = { essential: "price_a", complete: "price_b" };
    expect(planForPrice("price_b", ids)).toBe("complete");
    expect(planForPrice("price_x", ids)).toBeNull();
    expect(planForPrice(undefined, ids)).toBeNull();
  });

  it("keeps the event running while a payment is retried, and pauses it once the subscription ends", () => {
    expect(eventStatusFor("active")).toBe("active");
    expect(eventStatusFor("trialing")).toBe("active");
    expect(eventStatusFor("past_due")).toBe("active");
    for (const s of ["canceled", "unpaid", "incomplete", "incomplete_expired", "paused"]) expect(eventStatusFor(s)).toBe("draft");
  });

  it("grows limits with the plan", () => {
    expect(PLANS.essential.limits.max_guests).toBeLessThan(PLANS.complete.limits.max_guests);
    expect(PLANS.complete.limits.max_guests).toBeLessThan(PLANS.destination.limits.max_guests);
  });

  it("formats monthly prices", () => {
    expect(formatMonthly(3900, "usd")).toMatch(/\$39/);
    expect(formatMonthly(null, "usd")).toBeNull();
  });
});

describe("checkout details", () => {
  it("accepts a valid form and normalises it", () => {
    const r = parseCheckoutDetails(form);
    expect(r.ok && r.details).toMatchObject({ plan: "complete", email: "niki@example.com", slug: "niki-tom", title: "Niki & Tom’s Wedding" });
  });

  it("derives the web address from the hosts when it is empty", () => {
    const r = parseCheckoutDetails({ ...form, slug: "" });
    expect(r.ok && r.details.slug).toBe(slugify("Niki & Tom"));
  });

  it("rejects bad input", () => {
    expect(parseCheckoutDetails({ ...form, plan: "gold" }).ok).toBe(false);
    expect(parseCheckoutDetails({ ...form, type: "party" }).ok).toBe(false);
    expect(parseCheckoutDetails({ ...form, email: "nope" }).ok).toBe(false);
    expect(parseCheckoutDetails({ ...form, slug: "Bad Slug!" }).ok).toBe(false);
    expect(parseCheckoutDetails({ ...form, slug: "dashboard" }).ok).toBe(false);
    expect(parseCheckoutDetails({ ...form, event_date: "2027-13-45" }).ok).toBe(false);
  });

  it("reserves app routes", () => {
    for (const s of ["pricing", "welcome", "admin", "api"]) expect(isReservedSlug(s)).toBe(true);
    expect(isReservedSlug("niki-tom")).toBe(false);
  });

  it("offers nearby web addresses when one is taken", () => {
    const c = slugCandidates("niki-tom", () => "zz9q");
    expect(c[0]).toBe("niki-tom");
    expect(c[1]).toBe("niki-tom-2");
    expect(c.at(-1)).toBe("niki-tom-zz9q");
    expect(new Set(c).size).toBe(c.length);
  });
});

describe("stripe webhook signature", () => {
  const stripe = new Stripe("sk_test_dummy");
  const secret = "whsec_test";
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } });

  it("accepts a correctly signed payload", () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect(stripe.webhooks.constructEvent(payload, header, secret).id).toBe("evt_1");
  });

  it("rejects a tampered payload or wrong secret", () => {
    const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
    expect(() => stripe.webhooks.constructEvent(payload.replace("sub_1", "sub_2"), header, secret)).toThrow();
    expect(() => stripe.webhooks.constructEvent(payload, header, "whsec_other")).toThrow();
  });
});
