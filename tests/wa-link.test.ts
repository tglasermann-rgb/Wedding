import { describe, expect, it } from "vitest";
import { waLink, waNumber } from "@/lib/messaging/wa-link";

describe("waNumber", () => {
  it("keeps international numbers", () => {
    expect(waNumber("+1 (305) 555-0101")).toEqual({ digits: "13055550101", international: true });
    expect(waNumber("0052 55 1234 5678")).toEqual({ digits: "525512345678", international: true });
    expect(waNumber("5215512345678")).toEqual({ digits: "5215512345678", international: true });
  });
  it("flags numbers without a country code", () => {
    expect(waNumber("305-555-0101")).toEqual({ digits: "3055550101", international: false });
  });
  it("rejects junk", () => {
    expect(waNumber("abc")).toBeNull();
    expect(waNumber("123")).toBeNull();
  });
});

describe("waLink", () => {
  it("encodes the message", () => {
    expect(waLink("13055550101", "Hi Ana & Leo!\nhttps://x.co/a?i=1")).toBe(
      "https://wa.me/13055550101?text=Hi%20Ana%20%26%20Leo!%0Ahttps%3A%2F%2Fx.co%2Fa%3Fi%3D1",
    );
  });
});
