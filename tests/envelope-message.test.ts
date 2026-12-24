import { describe, expect, it } from "vitest";
import { envelopeMessageText } from "@/lib/messaging/email-html";

describe("envelopeMessageText", () => {
  it("drops a line left with only its label once the link is removed", () => {
    const m = "Dear the Riess family, you're invited to our wedding. 💌\n\nOpen your invitation: https://celebrate.host/x/invite?i=abc";
    expect(envelopeMessageText(m)).toBe("Dear the Riess family, you're invited to our wedding. 💌");
  });
  it("keeps the words around a link in a sentence", () => {
    expect(envelopeMessageText("See https://a.b/c for the details.")).toBe("See for the details.");
  });
  it("keeps text without links as written", () => {
    expect(envelopeMessageText("Line one\nLine two\n\nBye")).toBe("Line one\nLine two\n\nBye");
  });
  it("drops a line that was only a link", () => {
    expect(envelopeMessageText("Hello\n\nhttps://a.b/c\n\nLove, us")).toBe("Hello\n\nLove, us");
  });
});
