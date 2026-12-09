/** Seating needs a guest can have; the seating suggestion understands these ids. */
export const NEEDS: { id: string; label: string }[] = [
  { id: "wheelchair", label: "Wheelchair" },
  { id: "walker", label: "Walker or cane" },
  { id: "near_exit", label: "Near an exit" },
  { id: "hard_of_hearing", label: "Hard of hearing" },
  { id: "low_vision", label: "Low vision" },
  { id: "away_from_speakers", label: "Away from the speakers" },
  { id: "high_chair", label: "High chair" },
];
export const needLabel = (id: string) => NEEDS.find((n) => n.id === id)?.label ?? id;

export const SUGGESTED_TAGS = ["Wedding party", "Immediate family", "Extended family", "College friends", "Work friends", "Neighbors", "Kids"];

/** RSVP buckets as couples think about them. */
export type Bucket = "attending" | "waiting" | "declined";
export function bucketOf(status: "pending" | "yes" | "no" | "maybe"): Bucket {
  return status === "yes" ? "attending" : status === "no" ? "declined" : "waiting";
}
