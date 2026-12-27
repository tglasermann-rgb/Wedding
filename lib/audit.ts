/** The super-admin's Activity tab: turns audit_log rows into plain sentences. */

export interface AuditRow {
  id: number; at: string; event_id: string | null; actor: string | null; actor_email: string | null;
  actor_kind: "user" | "guest" | "system"; table_name: string; op: "insert" | "update" | "delete";
  row_id: string | null; label: string | null; changes: Record<string, unknown> | null;
}

const NOUNS: Record<string, string> = {
  events: "event settings", households: "household", guests: "guest", rsvp_responses: "RSVP", rsvp_questions: "RSVP question",
  event_sessions: "event session", event_sites: "website", tasks: "task", timeline_items: "timeline item",
  message_templates: "message template", campaigns: "campaign", automations: "automation", venue_layouts: "floor plan",
  seating_tables: "table", seat_assignments: "seat", seating_constraints: "seating rule", layout_items: "floor-plan item",
  event_members: "team member", photos: "photo", event_budgets: "budget", vendors: "vendor", vendor_payments: "vendor payment",
};

/** Column names as people say them. */
const FIELDS: Record<string, string> = {
  first_name: "first name", last_name: "last name", is_child: "child", is_plus_one: "plus-one", email_opt_out: "email opt-out",
  whatsapp_opt_out: "WhatsApp opt-out", checked_in_at: "check-in", max_plus_ones: "plus-ones", done_at: "done", due_date: "due date",
  start_time: "start time", end_time: "end time", event_date: "date", rsvp_deadline: "RSVP deadline", final_count: "final count",
  final_count_at: "final count date", final_count_due: "final count due", photos_enabled: "photos", checkin_qr: "QR check-in", meal_options: "meal options",
  table_id: "table", household_id: "household", starts_at: "start", venue_name: "venue", map_url: "map link", dress_code: "dress code", per_guest: "per guest",
  wa_template_name: "WhatsApp template", scheduled_at: "schedule", days_before: "days before", share_enabled: "sharing",
  theme_id: "theme", seat_index: "seat", paid_on: "paid", contact_name: "contact",
};
export const fieldName = (k: string) => FIELDS[k] ?? k.replace(/_/g, " ");

export function who(r: Pick<AuditRow, "actor_kind" | "actor_email">): string {
  if (r.actor_kind === "guest") return "A guest (RSVP page)";
  if (r.actor_kind === "system") return "Celebrate (system)";
  return r.actor_email ?? "Someone";
}

/** "added guest Ana Ruiz", "changed guest Ana Ruiz (email, phone)", "seated Ana Ruiz → Mesa 3". */
export function describe(r: AuditRow): string {
  const noun = NOUNS[r.table_name] ?? r.table_name.replace(/_/g, " ");
  const label = r.label ? ` ${r.label}` : "";
  if (r.table_name === "session_invites") return r.op === "delete" ? `took${label} off an event` : `invited${label} to an event`;
  if (r.table_name === "guest_not_duplicates") return r.op === "delete" ? "unmarked two guests as different people" : "marked two guests as different people";
  if (r.table_name === "session_checkins") return r.op === "delete" ? `undid the check-in of${label} at an event` : `checked${label} in at an event`;
  if (r.table_name === "seat_assignments") return r.op === "delete" ? `unseated${label}` : `seated${label}`;
  if (r.table_name === "rsvp_responses") return r.op === "delete" ? `cleared the RSVP of${label}` : `set the RSVP of${label}`;
  if (r.table_name === "event_members") return r.op === "insert" ? `added${label} to the team` : r.op === "delete" ? `removed${label} from the team` : `changed the access of${label}`;
  if (r.op === "insert") return `added ${noun}${label}`;
  if (r.op === "delete") return `deleted ${noun}${label}`;
  const fields = Object.keys(r.changes ?? {});
  return `changed ${noun}${label}${fields.length ? ` (${fields.map(fieldName).join(", ")})` : ""}`;
}

/** Field-by-field detail of an update, values shortened for the screen. */
export function changeLines(r: AuditRow): { field: string; from: string; to: string }[] {
  if (r.op !== "update" || !r.changes) return [];
  return Object.entries(r.changes).map(([k, v]) => {
    const [from, to] = Array.isArray(v) ? v : [undefined, v];
    return { field: fieldName(k), from: show(from), to: show(to) };
  });
}

export function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 79)}…` : s;
}
