import { describe, expect, it } from "vitest";
import { cleanName, isEventPhotoPath, photoExt } from "@/lib/photos";

describe("guest photos", () => {
  it("accepts common photo types and HEIC by file name", () => {
    expect(photoExt("image/jpeg")).toBe("jpg");
    expect(photoExt("image/heic")).toBe("heic");
    expect(photoExt("", "IMG_0042.HEIC")).toBe("heic");
    expect(photoExt("application/octet-stream", "a.jpeg")).toBe("jpg");
  });
  it("rejects everything else", () => {
    expect(photoExt("image/gif")).toBeNull();
    expect(photoExt("video/mp4", "clip.mp4")).toBeNull();
    expect(photoExt("text/html", "x.jpg")).toBeNull();
  });
  it("only confirms paths issued for the event", () => {
    const ev = "6c1b1c3e-2d1f-4c55-9d37-0b7f5d1e0a11";
    expect(isEventPhotoPath(ev, `${ev}/0b7f5d1e-2d1f-4c55-9d37-6c1b1c3e0a11.jpg`)).toBe(true);
    expect(isEventPhotoPath(ev, `other/0b7f5d1e-2d1f-4c55-9d37-6c1b1c3e0a11.jpg`)).toBe(false);
    expect(isEventPhotoPath(ev, `${ev}/../secret.jpg`)).toBe(false);
  });
  it("tidies the uploader name", () => {
    expect(cleanName("  Aunt   Rosa ")).toBe("Aunt Rosa");
    expect(cleanName(42)).toBe("");
  });
});
