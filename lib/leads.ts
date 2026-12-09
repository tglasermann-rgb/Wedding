export const LEAD_STATUSES = ["new", "contacted", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", won: "Won", lost: "Lost" };

export type LeadInput = {
  name: string;
  email: string;
  phone: string | null;
  event_type: string | null;
  event_date: string | null;
  guest_count: number | null;
  message: string | null;
  source: string | null;
};

export type LeadRow = LeadInput & { id: string; status: LeadStatus; notes: string | null; created_at: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v: FormDataEntryValue | null, max: number) => {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  return s ? s.slice(0, max) : null;
};

/** Validate the public contact form. Returns the row to insert or a message for the visitor. */
export function parseLead(fd: FormData, today = new Date()): { ok: true; lead: LeadInput } | { ok: false; error: string } {
  const name = clean(fd.get("name"), 120);
  const email = clean(fd.get("email"), 200)?.toLowerCase() ?? null;
  if (!name) return { ok: false, error: "Please tell us your name." };
  if (!email || !EMAIL.test(email)) return { ok: false, error: "That email doesn’t look right." };

  const phone = clean(fd.get("phone"), 40);
  if (phone && !/^[+\d][\d\s().-]{5,}$/.test(phone)) return { ok: false, error: "That phone number doesn’t look right." };

  let event_date = clean(fd.get("event_date"), 12);
  if (event_date) {
    const d = new Date(event_date + "T12:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event_date) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== event_date) return { ok: false, error: "Please pick a valid date." };
    const yesterday = new Date(today.getTime() - 86_400_000).toISOString().slice(0, 10);
    if (event_date < yesterday) return { ok: false, error: "That date is in the past." };
  } else event_date = null;

  const rawCount = clean(fd.get("guest_count"), 7);
  const guest_count = rawCount ? Number(rawCount.replace(/[^\d]/g, "")) : null;
  if (rawCount && (!Number.isFinite(guest_count) || guest_count! > 100000)) return { ok: false, error: "Please enter a number of guests." };

  const message = typeof fd.get("message") === "string" ? (fd.get("message") as string).trim().slice(0, 4000) || null : null;

  return {
    ok: true,
    lead: { name, email, phone, event_type: clean(fd.get("event_type"), 40), event_date, guest_count, message, source: clean(fd.get("source"), 80) },
  };
}
