import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

export function normalizePhone(raw: string | null | undefined, defaultCountry: CountryCode = "US"): string | null {
  if (!raw) return null;
  const p = parsePhoneNumberFromString(String(raw).trim(), defaultCountry);
  return p?.isValid() ? p.number : null;
}

export interface ImportRow {
  household: string;
  first_name: string;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  side?: string | null;
  tags: string[];
  is_child: boolean;
  plus_ones: number;
  /** Names of the events this person is invited to ("Shabbat dinner; Wedding"), as written in the sheet. */
  events: string[];
}

const ALIASES: Record<keyof Omit<ImportRow, "tags"> | "tags", string[]> = {
  household: ["household", "family", "invitation", "group", "party", "familia", "invitacion", "invitación", "grupo"],
  first_name: ["first_name", "first name", "firstname", "first", "name", "nombre"],
  last_name: ["last_name", "last name", "lastname", "last", "surname", "apellido", "apellidos"],
  email: ["email", "e-mail", "email address", "mail", "correo"],
  phone: ["phone", "phone number", "mobile", "cell", "whatsapp", "telefono", "teléfono", "celular", "movil", "móvil"],
  side: ["side", "guest of", "lado", "de parte de"],
  tags: ["tags", "tag", "category", "categories", "etiquetas", "grupo2", "categoria", "categoría"],
  is_child: ["is_child", "child", "is child", "kid", "minor", "niño", "nino", "menor"],
  plus_ones: ["plus_ones", "plus ones", "plus-ones", "+1", "acompañantes", "acompanantes"],
  events: ["events", "event", "invited to", "eventos", "evento", "invitado a", "invitada a"],
};

const norm = (s: string) => s.trim().toLowerCase();
const fold = (s: string) => norm(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
const splitList = (v: string) => v.split(/[,;|]/).map((t) => t.trim()).filter(Boolean);
const ALL = ["all", "everything", "all events", "todo", "todos", "todos los eventos"];

/**
 * Turns event names from a sheet into session ids. Matching ignores case and accents;
 * "all" / "todos" means every event. Names that match no event are returned in `unknown`.
 */
export function matchEvents(names: string[], sessions: { id: string; name: string }[]): { ids: string[]; unknown: string[] } {
  const ids = new Set<string>();
  const unknown: string[] = [];
  for (const n of names) {
    if (ALL.includes(fold(n))) { sessions.forEach((s) => ids.add(s.id)); continue; }
    const hit = sessions.find((s) => fold(s.name) === fold(n));
    if (hit) ids.add(hit.id);
    else unknown.push(n);
  }
  return { ids: [...ids], unknown };
}

/** Event names a person is invited to: their own cell, or, when it is empty, those listed for the rest of their invitation. */
export function eventsFor(guest: ImportRow, household: { guests: ImportRow[] }): string[] {
  return guest.events.length ? guest.events : [...new Set(household.guests.flatMap((g) => g.events))];
}
const truthy = (v: unknown) => ["1", "si", "sí", "yes", "true", "x"].includes(norm(String(v ?? "")));

export interface ImportResult { rows: ImportRow[]; errors: { line: number; message: string }[] }

/** Map spreadsheet rows (header -> value) to import rows. Rows without a household use "First Last". */
export function mapImportRows(records: Record<string, unknown>[], defaultCountry: CountryCode = "US"): ImportResult {
  const rows: ImportRow[] = [];
  const errors: ImportResult["errors"] = [];
  records.forEach((rec, i) => {
    const get = (k: keyof typeof ALIASES) => {
      for (const [h, v] of Object.entries(rec)) if (ALIASES[k].includes(norm(h))) return v == null ? "" : String(v).trim();
      return "";
    };
    const first = get("first_name");
    if (!first) { if (Object.values(rec).some((v) => String(v ?? "").trim())) errors.push({ line: i + 2, message: "Missing first name" }); return; }
    const phoneRaw = get("phone");
    const phone = normalizePhone(phoneRaw, defaultCountry);
    if (phoneRaw && !phone) errors.push({ line: i + 2, message: `Invalid phone number: ${phoneRaw}` });
    const email = get("email").toLowerCase();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push({ line: i + 2, message: `Invalid email: ${email}` });
    const last = get("last_name");
    rows.push({
      household: get("household") || `${first} ${last}`.trim(),
      first_name: first,
      last_name: last || null,
      email: email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
      phone,
      side: get("side") || null,
      tags: splitList(get("tags")),
      is_child: truthy(get("is_child")),
      plus_ones: Number.parseInt(get("plus_ones") || "0", 10) || 0,
      events: splitList(get("events")),
    });
  });
  return { rows, errors };
}

/** Group rows into households, preserving order. */
export function groupHouseholds(rows: ImportRow[]) {
  const map = new Map<string, { name: string; side: string | null; tags: string[]; plus_ones: number; guests: ImportRow[] }>();
  for (const r of rows) {
    const key = norm(r.household);
    if (!map.has(key)) map.set(key, { name: r.household, side: r.side ?? null, tags: [], plus_ones: 0, guests: [] });
    const h = map.get(key)!;
    h.guests.push(r);
    h.tags = [...new Set([...h.tags, ...r.tags])];
    h.plus_ones = Math.max(h.plus_ones, r.plus_ones);
    h.side ??= r.side ?? null;
  }
  return [...map.values()];
}
