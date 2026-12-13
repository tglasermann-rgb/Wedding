/** Invitations where nobody has an email or phone. One contact per couple or family is enough: they answer for everyone. */
export function householdsWithoutContact(guests: { household_id: string; email: string | null; phone: string | null }[]): number {
  const reachable = new Set(guests.filter((g) => g.email || g.phone).map((g) => g.household_id));
  return new Set(guests.map((g) => g.household_id).filter((h) => !reachable.has(h))).size;
}
