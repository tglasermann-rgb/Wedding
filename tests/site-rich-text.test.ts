import { describe, expect, it } from "vitest";
import { textBlocks } from "@/lib/site/rich-text";

describe("textBlocks", () => {
  it("turns dash lines into one list", () => {
    expect(textBlocks("- Malva\n- Sterling Joyeros\n- Azulu")).toEqual([{ kind: "ul", items: ["Malva", "Sterling Joyeros", "Azulu"] }]);
  });
  it("keeps text before and after a list as paragraphs", () => {
    expect(textBlocks("Our favourites:\n- Malva\n• Azulu\n\nHave fun!")).toEqual([
      { kind: "p", text: "Our favourites:" },
      { kind: "ul", items: ["Malva", "Azulu"] },
      { kind: "p", text: "Have fun!" },
    ]);
  });
  it("leaves plain text and hyphenated words alone", () => {
    expect(textBlocks("Dress code: semi-formal\nno jeans")).toEqual([{ kind: "p", text: "Dress code: semi-formal\nno jeans" }]);
    expect(textBlocks("-5 degrees at night")).toEqual([{ kind: "p", text: "-5 degrees at night" }]);
    expect(textBlocks("")).toEqual([]);
  });
});
