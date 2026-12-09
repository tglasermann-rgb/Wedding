/** Entry passes: the household's personal invitation link doubles as its ticket. Pure. */

export const passUrl = (appUrl: string, slug: string, token: string) => `${appUrl}/${slug}?i=${token}`;

/** Pulls the household token out of a scanned value: a pass URL (?i=…) or the bare token. */
export function tokenFromScan(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  try {
    const i = new URL(v).searchParams.get("i");
    if (i) return /^[A-Za-z0-9_-]{6,128}$/.test(i) ? i : null;
    return null;
  } catch {
    /* not a URL */
  }
  return /^[A-Za-z0-9_-]{6,128}$/.test(v) ? v : null;
}
