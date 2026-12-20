/** How an invitation is addressed: one person, a couple, or a whole family. Pure, shared by UI, actions and tests. */
import { z } from "zod";

export type InvitationKind = "single" | "couple" | "family";
export const TITLES = ["", "Mr", "Mrs", "Ms", "Miss", "Dr"] as const;

export interface InvitationPeople {
  kind: InvitationKind;
  title?: string;
  first: string;
  last?: string;
  /** Second person of a couple. */
  first2?: string;
  last2?: string;
  /** Other family members' names (optional), and how many people the family is in total. */
  members?: string[];
  size?: number;
  /** One person only: they may bring a plus one, whom they name when they RSVP. */
  plusOne?: boolean;
}

const clean = (s: string | undefined | null) => (s ?? "").replace(/\s+/g, " ").trim();

/**
 * The name written on the invitation:
 *  single  → "Mr Mateo Rivera"
 *  couple  → "Mateo & Lucía Rivera" (same last name) or "Mateo Rivera & Lucía Morales"
 *  family  → "Mr Mateo Rivera and Family"
 *  single with a plus one → "Mr Mateo Rivera and Guest"
 */
export function invitationName(p: InvitationPeople): string {
  const title = clean(p.title);
  const first = clean(p.first), last = clean(p.last);
  const one = [title, first, last].filter(Boolean).join(" ");
  if (p.kind === "couple") {
    const first2 = clean(p.first2), last2 = clean(p.last2) || last;
    if (!first2) return one;
    if (!last || last2.toLowerCase() === last.toLowerCase()) return [title, `${first} & ${first2}`, last2].filter(Boolean).join(" ");
    return `${one} & ${first2} ${last2}`;
  }
  if (p.kind === "family") return one ? `${one} and Family` : "";
  if (p.plusOne && one) return `${one} and Guest`;
  return one;
}

/** How many plus-ones an invitation may bring: one for a single person who was given a plus one, none otherwise. */
export function plusOnesFor(p: Pick<InvitationPeople, "kind" | "plusOne">): number {
  return p.kind === "single" && p.plusOne ? 1 : 0;
}

/** The people (guests) an invitation creates. Unnamed family members get a placeholder the family can rename when they RSVP. */
export function invitationGuests(p: InvitationPeople): { first_name: string; last_name: string | null; is_child: boolean }[] {
  const last = clean(p.last) || null;
  const people = [{ first_name: clean(p.first), last_name: last, is_child: false }];
  if (p.kind === "couple" && clean(p.first2)) people.push({ first_name: clean(p.first2), last_name: clean(p.last2) || last, is_child: false });
  if (p.kind === "family") {
    for (const m of (p.members ?? []).map(clean).filter(Boolean)) {
      const [f, ...l] = m.split(" ");
      people.push({ first_name: f, last_name: l.join(" ") || last, is_child: false });
    }
    const size = Math.min(Math.max(Math.round(p.size ?? people.length), people.length), 20);
    for (let i = people.length; i < size; i++) people.push({ first_name: "Guest", last_name: last, is_child: false });
  }
  return people.filter((x) => x.first_name);
}

/** What kind an existing invitation looks like, from its people. */
export function kindOf(name: string, people: number): InvitationKind {
  if (/\band family\b|\by familia\b/i.test(name) || people > 2) return "family";
  return people === 2 ? "couple" : "single";
}

export const newInvitationSchema = z.object({
  kind: z.enum(["single", "couple", "family"]),
  title: z.string().max(10).optional(),
  first: z.string().trim().min(1, "Add a first name").max(60),
  last: z.string().max(80).optional(),
  first2: z.string().max(60).optional(),
  last2: z.string().max(80).optional(),
  members: z.array(z.string().max(120)).max(20).optional(),
  size: z.number().int().min(1).max(20).optional(),
  plusOne: z.boolean().optional(),
  name: z.string().max(160).optional(),
  email: z.string().trim().toLowerCase().email("That email doesn't look right").max(200).or(z.literal("")).optional(),
  phone: z.string().max(40).optional(),
  side: z.string().max(60).optional(),
  tags: z.array(z.string().min(1).max(40)).max(30).optional(),
});
export type NewInvitation = z.input<typeof newInvitationSchema>;
