import { describe, expect, it } from "vitest";
import { passUrl, tokenFromScan } from "@/lib/pass";

describe("entry pass", () => {
  it("builds the personal link", () => {
    expect(passUrl("https://x.com", "demo", "abc123")).toBe("https://x.com/demo?i=abc123");
  });
  it("reads the token from a scanned link or a bare token", () => {
    expect(tokenFromScan("https://getcelebra.com/demo?i=4f9a01cc77")).toBe("4f9a01cc77");
    expect(tokenFromScan("  4f9a01cc77 ")).toBe("4f9a01cc77");
  });
  it("rejects anything else", () => {
    expect(tokenFromScan("https://example.com/no-token")).toBeNull();
    expect(tokenFromScan("hello world")).toBeNull();
    expect(tokenFromScan("https://x.com/?i=<script>")).toBeNull();
    expect(tokenFromScan("")).toBeNull();
  });
});
