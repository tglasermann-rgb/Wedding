import { describe, expect, it } from "vitest";
import { buildEnvelopeEmailHtml, emailPlainText } from "@/lib/messaging/email-html";

const base = { heading: "You're invited — Nicole & Tom", hosts: "Nicole & Tom", details: "April 1 – 3, 2027", linkLabel: "Open your invitation",
  link: "https://celebrate.host/n/invite?i=abc", unsubscribeUrl: "https://celebrate.host/api/t/u/1" };

describe("emailPlainText", () => {
  it("carries the words, the link and the unsubscribe link of the HTML", () => {
    const t = emailPlainText({ ...base, message: "Dear Jack, we'd love to celebrate with you!" });
    expect(t).toContain("You're invited — Nicole & Tom");
    expect(t).toContain("April 1 – 3, 2027");
    expect(t).toContain("Dear Jack");
    expect(t).toContain("Open your invitation: https://celebrate.host/n/invite?i=abc");
    expect(t).toContain("Reply to this email");
    expect(t).toContain("Unsubscribe: https://celebrate.host/api/t/u/1");
  });
  it("doesn't repeat the link when the message already has it", () => {
    const t = emailPlainText({ ...base, message: "Open it here: https://celebrate.host/n/invite?i=abc" });
    expect(t.split("https://celebrate.host/n/invite?i=abc").length).toBe(2);
  });
});

describe("buildEnvelopeEmailHtml text", () => {
  it("shows a visible link and who sent it, not only the envelope image", () => {
    const html = buildEnvelopeEmailHtml({ hosts: "Nicole & Tom", envelopeUrl: "https://celebrate.host/e.png", inviteUrl: "https://celebrate.host/n/invite?i=abc",
      dateText: "April 1 – 3, 2027", venue: "", message: "Hi", bg: "#fff", fg: "#000", accent: "#000", onAccent: "#fff",
      trackClick: (u) => `https://celebrate.host/api/t/c/1?u=${encodeURIComponent(u)}`, pixelUrl: "https://celebrate.host/api/t/o/1" });
    expect(html).toContain(">https://celebrate.host/n/invite?i=abc</a>");
    expect(html).toContain("Nicole &amp; Tom added you to their guest list");
  });
});
