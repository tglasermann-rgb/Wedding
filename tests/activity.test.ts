import { describe, expect, it } from "vitest";
import { activityText, collapseRsvps, timeAgo } from "@/lib/activity";

describe("activity feed", () => {
  it("collapses one guest's sessions into a single line with the best answer", () => {
    const items = collapseRsvps([
      { guest_id: "g1", status: "no", channel: "web", responded_at: "2026-12-01T10:00:00Z", name: "Ana Ruiz" },
      { guest_id: "g1", status: "yes", channel: "web", responded_at: "2026-12-01T10:00:05Z", name: "Ana Ruiz" },
      { guest_id: "g2", status: "maybe", channel: "whatsapp", responded_at: "2026-12-01T09:00:00Z", name: "Leo" },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ status: "yes", at: "2026-12-01T10:00:05Z" });
    expect(activityText(items[0])).toBe("Ana Ruiz is coming");
    expect(activityText(items[1])).toBe("Leo said maybe");
  });

  it("names the event of a check-in when there is one", () => {
    expect(activityText({ id: "a", kind: "checkin", at: "2026-12-01T10:00:00Z", name: "Ana Ruiz" })).toBe("Ana Ruiz arrived");
    expect(activityText({ id: "b", kind: "checkin", at: "2026-12-01T10:00:00Z", name: "Ana Ruiz", where: "Shabbat dinner" })).toBe("Ana Ruiz arrived at Shabbat dinner");
  });

  it("formats relative times", () => {
    const now = Date.parse("2026-12-09T12:00:00Z");
    expect(timeAgo("2026-12-09T11:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-09T11:30:00Z", now)).toBe("30 min ago");
    expect(timeAgo("2026-12-09T09:00:00Z", now)).toBe("3 h ago");
    expect(timeAgo("2026-12-08T10:00:00Z", now)).toBe("yesterday");
  });
});
