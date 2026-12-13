import { describe, expect, it } from "vitest";
import { AREAS, PRESETS, describeAccess, effectiveAccess, permissionsFromForm, roleFor } from "@/lib/permissions";

describe("effectiveAccess", () => {
  it("gives hosts and admins everything, and outsiders nothing", () => {
    expect(new Set(Object.values(effectiveAccess({ role: "owner" })))).toEqual(new Set(["edit"]));
    expect(new Set(Object.values(effectiveAccess({ role: null, admin: true })))).toEqual(new Set(["edit"]));
    expect(new Set(Object.values(effectiveAccess({ role: null })))).toEqual(new Set(["none"]));
  });

  it("uses per-area choices and falls back to the role for older members", () => {
    const a = effectiveAccess({ role: "editor", permissions: { guests: "view", tasks: "none", seating: "bogus" } });
    expect(a.guests).toBe("view");
    expect(a.tasks).toBe("none");
    expect(a.seating).toBe("edit");
    expect(effectiveAccess({ role: "viewer", permissions: null }).messages).toBe("view");
  });

  it("keeps the budget private from helpers whose access was set tab by tab", () => {
    expect(effectiveAccess({ role: "editor", permissions: { guests: "edit" } }).budget).toBe("none");
    expect(effectiveAccess({ role: "editor", permissions: { budget: "view" } }).budget).toBe("view");
    expect(effectiveAccess({ role: "editor", permissions: null }).budget).toBe("edit");
    expect(effectiveAccess({ role: "owner", permissions: { guests: "view" } }).budget).toBe("edit");
  });
});

describe("team form helpers", () => {
  it("reads the form, treating missing or odd values as hidden", () => {
    const fd = new FormData();
    fd.set("perm_guests", "edit");
    fd.set("perm_seating", "view");
    fd.set("perm_tasks", "admin");
    const p = permissionsFromForm(fd);
    expect(p).toMatchObject({ guests: "edit", seating: "view", tasks: "none", settings: "none" });
    expect(Object.keys(p)).toEqual([...AREAS]);
    expect(roleFor(p)).toBe("editor");
    expect(roleFor({ ...p, guests: "view" })).toBe("viewer");
  });

  it("describes access in one line", () => {
    const check = PRESETS.find((p) => p.id === "checkin")!.permissions;
    expect(describeAccess(check)).toBe("Edits Check-in");
    expect(describeAccess(PRESETS.find((p) => p.id === "planner")!.permissions)).toBe("Edits everything");
    expect(describeAccess(PRESETS.find((p) => p.id === "viewer")!.permissions)).toBe("Sees everything");
    expect(describeAccess({ ...check, checkin: "none" })).toBe("No access");
  });

  it("gives every preset a value for every area", () => {
    for (const p of PRESETS) expect(Object.keys(p.permissions).sort()).toEqual([...AREAS].sort());
  });
});
