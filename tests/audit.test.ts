import { describe as group, expect, it } from "vitest";
import { changeLines, describe, who, type AuditRow } from "@/lib/audit";

const row = (p: Partial<AuditRow>): AuditRow => ({
  id: 1, at: "2026-12-11T10:00:00Z", event_id: "e", actor: "u", actor_email: "monica@example.com", actor_kind: "user",
  table_name: "guests", op: "insert", row_id: "g", label: "Ana Ruiz", changes: null, ...p,
});

group("audit sentences", () => {
  it("says who did it", () => {
    expect(who(row({}))).toBe("monica@example.com");
    expect(who(row({ actor_kind: "guest", actor_email: null }))).toBe("A guest (RSVP page)");
    expect(who(row({ actor_kind: "system", actor_email: null }))).toBe("Celebrate (system)");
  });

  it("describes adds, changes and deletes", () => {
    expect(describe(row({}))).toBe("added guest Ana Ruiz");
    expect(describe(row({ op: "update", changes: { email: ["a@x.com", "b@x.com"], first_name: ["Ana", "Anna"] } }))).toBe("changed guest Ana Ruiz (email, first name)");
    expect(describe(row({ op: "delete", table_name: "tasks", label: "Book the band" }))).toBe("deleted task Book the band");
    expect(describe(row({ table_name: "session_invites" }))).toBe("invited Ana Ruiz to an event");
    expect(describe(row({ table_name: "session_checkins" }))).toBe("checked Ana Ruiz in at an event");
    expect(describe(row({ table_name: "session_checkins", op: "delete" }))).toBe("undid the check-in of Ana Ruiz at an event");
    expect(describe(row({ table_name: "seat_assignments", label: "Ana Ruiz → Mesa 3" }))).toBe("seated Ana Ruiz → Mesa 3");
    expect(describe(row({ table_name: "rsvp_responses", op: "update", label: "Ana Ruiz: yes" }))).toBe("set the RSVP of Ana Ruiz: yes");
  });

  it("lists field changes", () => {
    expect(changeLines(row({ op: "update", changes: { phone: [null, "+1 555"], is_child: [false, true] } }))).toEqual([
      { field: "phone", from: "—", to: "+1 555" },
      { field: "child", from: "false", to: "true" },
    ]);
  });
});
