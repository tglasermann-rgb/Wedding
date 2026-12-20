import { describe, expect, it } from "vitest";
import { invitationGuests, invitationName, kindOf, newInvitationSchema, plusOnesFor } from "@/lib/guests/invitation";

describe("invitationName", () => {
  it("names one person with a title", () => {
    expect(invitationName({ kind: "single", title: "Mr", first: "Mateo", last: "Rivera" })).toBe("Mr Mateo Rivera");
  });
  it("names a couple sharing a last name", () => {
    expect(invitationName({ kind: "couple", first: "Mateo", last: "Rivera", first2: "Lucía" })).toBe("Mateo & Lucía Rivera");
    expect(invitationName({ kind: "couple", first: "Mateo", last: "Rivera", first2: "Lucía", last2: "rivera" })).toBe("Mateo & Lucía rivera");
  });
  it("names a couple with different last names", () => {
    expect(invitationName({ kind: "couple", first: "Mateo", last: "Rivera", first2: "Lucía", last2: "Morales" })).toBe("Mateo Rivera & Lucía Morales");
  });
  it("names a family", () => {
    expect(invitationName({ kind: "family", title: "Mr", first: "Mateo", last: "Rivera" })).toBe("Mr Mateo Rivera and Family");
  });
});

describe("invitationGuests", () => {
  it("creates both people of a couple", () => {
    expect(invitationGuests({ kind: "couple", first: "Mateo", last: "Rivera", first2: "Lucía", last2: "Morales" }).map((g) => `${g.first_name} ${g.last_name}`))
      .toEqual(["Mateo Rivera", "Lucía Morales"]);
  });
  it("pads a family to its size with placeholders", () => {
    const g = invitationGuests({ kind: "family", first: "Mateo", last: "Rivera", members: ["Lucía", "Leo Morales"], size: 5 });
    expect(g).toHaveLength(5);
    expect(g[1]).toMatchObject({ first_name: "Lucía", last_name: "Rivera" });
    expect(g[2]).toMatchObject({ first_name: "Leo", last_name: "Morales" });
    expect(g[4].first_name).toBe("Guest");
  });
  it("caps a family at 20 people", () => {
    expect(invitationGuests({ kind: "family", first: "A", size: 99 })).toHaveLength(20);
  });
});

describe("kindOf", () => {
  it("guesses the kind from the name and head count", () => {
    expect(kindOf("Mr Mateo Rivera and Family", 1)).toBe("family");
    expect(kindOf("Mateo & Lucía", 2)).toBe("couple");
    expect(kindOf("Mateo", 1)).toBe("single");
  });
});

describe("plus one", () => {
  it("names one person with a plus one", () => {
    expect(invitationName({ kind: "single", title: "Mr", first: "Mateo", last: "Rivera", plusOne: true })).toBe("Mr Mateo Rivera and Guest");
  });
  it("gives one plus-one seat to a single person only", () => {
    expect(plusOnesFor({ kind: "single", plusOne: true })).toBe(1);
    expect(plusOnesFor({ kind: "single" })).toBe(0);
    expect(plusOnesFor({ kind: "couple", plusOne: true })).toBe(0);
    expect(plusOnesFor({ kind: "family", plusOne: true })).toBe(0);
  });
  it("doesn't create the plus one up front (they name them when they RSVP)", () => {
    expect(invitationGuests({ kind: "single", first: "Mateo", plusOne: true })).toHaveLength(1);
  });
  it("accepts the flag in a new invitation", () => {
    expect(newInvitationSchema.parse({ kind: "single", first: "Mateo", plusOne: true }).plusOne).toBe(true);
  });
});
