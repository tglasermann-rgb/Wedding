/**
 * Event time zones are IANA names ("America/Bogota"). Older events could save free text
 * ("bogota "), which makes Intl throw and takes the page down; everything that formats a
 * date with the event's zone goes through safeTimeZone.
 */
const FALLBACK = "UTC";

let zones: string[] | null = null;
/** Every IANA zone this runtime knows. */
export function allTimeZones(): string[] {
  if (!zones) {
    try {
      zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
    } catch {
      zones = [];
    }
    if (!zones.includes("UTC")) zones = ["UTC", ...zones];
  }
  return zones;
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const key = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[\s_-]+/g, "");

/** A valid zone for what was typed: the zone itself, or the zone whose city matches ("bogota" → "America/Bogota"); null when nothing matches. */
export function matchTimeZone(input: string | null | undefined): string | null {
  const t = (input ?? "").trim();
  if (!t) return null;
  if (isValidTimeZone(t)) {
    const exact = allTimeZones().find((z) => z.toLowerCase() === t.toLowerCase());
    return exact ?? t;
  }
  const k = key(t);
  return allTimeZones().find((z) => key(z) === k || key(z.split("/").pop() ?? "") === k) ?? null;
}

/** Always usable in Intl: the event's zone, the closest match, or UTC. */
export function safeTimeZone(tz: string | null | undefined): string {
  return matchTimeZone(tz) ?? FALLBACK;
}
