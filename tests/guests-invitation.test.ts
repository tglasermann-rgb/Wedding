import { describe, expect, it } from "vitest";
import { invitationGuests, invitationName, kindOf } from "@/lib/guests/invitation";

describe("invitationName", () => {
  it("names one person with a title", () => {
    expect(invitationName({ kind: "single", title: "Mr", first: "Tomas", last: "Glasermann" })).toBe("Mr Tomas Glasermann");
  });
  it("names a couple sharing a last name", () => {
    expect(invitationName({ kind: "couple", first: "Tomas", last: "Glasermann", first2: "Daniela" })).toBe("Tomas & Daniela Glasermann");
    expect(invitationName({ kind: "couple", first: "Tomas", last: "Glasermann", first2: "Daniela", last2: "glasermann" })).toBe("Tomas & Daniela glasermann");
  });
  it("names a couple with different last names", () => {
    expect(invitationName({ kind: "couple", first: "Tomas", last: "Glasermann", first2: "Daniela", last2: "Cohen" })).toBe("Tomas Glasermann & Daniela Cohen");
  });
  it("names a family", () => {
    expect(invitationName({ kind: "family", title: "Mr", first: "Tomas", last: "Glasermann" })).toBe("Mr Tomas Glasermann and Family");
  });
});

describe("invitationGuests", () => {
  it("creates both people of a couple", () => {
    expect(invitationGuests({ kind: "couple", first: "Tomas", last: "Glasermann", first2: "Daniela", last2: "Cohen" }).map((g) => `${g.first_name} ${g.last_name}`))
      .toEqual(["Tomas Glasermann", "Daniela Cohen"]);
  });
  it("pads a family to its size with placeholders", () => {
    const g = invitationGuests({ kind: "family", first: "Tomas", last: "Glasermann", members: ["Daniela", "Leo Cohen"], size: 5 });
    expect(g).toHaveLength(5);
    expect(g[1]).toMatchObject({ first_name: "Daniela", last_name: "Glasermann" });
    expect(g[2]).toMatchObject({ first_name: "Leo", last_name: "Cohen" });
    expect(g[4].first_name).toBe("Guest");
  });
  it("caps a family at 20 people", () => {
    expect(invitationGuests({ kind: "family", first: "A", size: 99 })).toHaveLength(20);
  });
});

describe("kindOf", () => {
  it("guesses the kind from the name and head count", () => {
    expect(kindOf("Mr Tomas Glasermann and Family", 1)).toBe("family");
    expect(kindOf("Tomas & Daniela", 2)).toBe("couple");
    expect(kindOf("Tomas", 1)).toBe("single");
  });
});
