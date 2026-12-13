/**
 * Who can do what in an event. Owners (the hosts) can do everything and manage the team.
 * Everyone else gets an access level per area (dashboard tab): none (tab hidden), view or edit.
 * Members added before per-area access keep their role's default: editor edits, viewer views.
 * The database applies the same rules (area_access in SQL), so edit rights hold outside the app too.
 */
import type { MemberRole } from "./types";

export const AREAS = ["guests", "seating", "timeline", "tasks", "budget", "messages", "invitation", "website", "photos", "checkin", "settings"] as const;
export type Area = (typeof AREAS)[number];
export type Access = "none" | "view" | "edit";
export type Permissions = Partial<Record<Area, Access>>;

export const AREA_LABELS: Record<Area, string> = {
  guests: "Guests & RSVPs", seating: "Seating", timeline: "Timeline", tasks: "Tasks", budget: "Budget & vendors", messages: "Messages",
  invitation: "Invitation", website: "Website", photos: "Photos", checkin: "Check-in", settings: "Event settings",
};

/** Dashboard path segment for each area. */
export const AREA_PATHS: Record<Area, string> = {
  guests: "/guests", seating: "/seating", timeline: "/timeline", tasks: "/tasks", budget: "/budget", messages: "/messages",
  invitation: "/invitation", website: "/site", photos: "/photos", checkin: "/checkin", settings: "/settings",
};

const all = (a: Access): Record<Area, Access> => Object.fromEntries(AREAS.map((k) => [k, a])) as Record<Area, Access>;

/** Starting points for the invite form; any area can then be changed. */
export const PRESETS: { id: string; label: string; hint: string; permissions: Record<Area, Access> }[] = [
  { id: "planner", label: "Wedding planner", hint: "Edits everything except who’s on the team", permissions: all("edit") },
  { id: "family", label: "Family helper", hint: "Sees guests and seating, helps with tasks", permissions: { ...all("none"), guests: "view", seating: "view", tasks: "edit", timeline: "view" } },
  { id: "checkin", label: "Check-in on the day", hint: "Only the check-in screen", permissions: { ...all("none"), checkin: "edit" } },
  { id: "viewer", label: "Can see everything", hint: "Read-only access to every tab", permissions: all("view") },
];

/**
 * Tabs added after per-tab access existed. Members whose access was set tab by tab get none of
 * these until the hosts give it (the budget is private); everyone else keeps their role's default.
 */
const PRIVATE_NEW: readonly Area[] = ["budget"];

const isAccess = (v: unknown): v is Access => v === "none" || v === "view" || v === "edit";

/** Effective access to every area for one member. */
export function effectiveAccess(m: { role: MemberRole | null; permissions?: unknown; admin?: boolean }): Record<Area, Access> {
  if (m.admin || m.role === "owner") return all("edit");
  if (!m.role) return all("none");
  const fallback: Access = m.role === "editor" ? "edit" : "view";
  const p = (m.permissions && typeof m.permissions === "object" ? m.permissions : {}) as Record<string, unknown>;
  const perTab = !!m.permissions && typeof m.permissions === "object";
  return Object.fromEntries(AREAS.map((a) => [a, isAccess(p[a]) ? p[a] : perTab && PRIVATE_NEW.includes(a) ? "none" : fallback])) as Record<Area, Access>;
}

/** Reads per-area choices from a form (fields named `perm_<area>`). Missing areas get none. */
export function permissionsFromForm(fd: FormData): Record<Area, Access> {
  return Object.fromEntries(AREAS.map((a) => {
    const v = fd.get(`perm_${a}`);
    return [a, isAccess(v) ? v : "none"];
  })) as Record<Area, Access>;
}

/** Stored role for a non-owner: informational, and what older code paths fall back on. */
export const roleFor = (p: Record<Area, Access>): MemberRole => (AREAS.some((a) => p[a] === "edit") ? "editor" : "viewer");

/** One line describing a member's access, e.g. "Edits Guests & RSVPs, Tasks · Sees Seating". */
export function describeAccess(p: Record<Area, Access>): string {
  const edit = AREAS.filter((a) => p[a] === "edit"), view = AREAS.filter((a) => p[a] === "view");
  if (edit.length === AREAS.length) return "Edits everything";
  if (view.length === AREAS.length) return "Sees everything";
  const parts = [edit.length ? `Edits ${edit.map((a) => AREA_LABELS[a]).join(", ")}` : "", view.length ? `Sees ${view.map((a) => AREA_LABELS[a]).join(", ")}` : ""];
  return parts.filter(Boolean).join(" · ") || "No access";
}
