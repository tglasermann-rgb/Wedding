"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import type { LayoutItemRow, SeatingTableRow } from "@/lib/types";

const tableInput = z.object({
  label: z.string().min(1).max(40),
  shape: z.enum(["round", "square", "rect"]),
  capacity: z.number().int().min(1).max(40),
  x: z.number(), y: z.number(),
  rotation: z.number().optional(),
  preset: z.string().max(40).nullable().optional(),
  size_in: z.number().int().min(12).max(600).nullable().optional(),
  one_sided: z.boolean().optional(),
});

export async function addTable(eventId: string, layoutId: string, input: z.infer<typeof tableInput>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { data, error } = await supabase.from("seating_tables").insert({ ...tableInput.parse(input), layout_id: layoutId, event_id: eventId }).select("*").single();
  if (error) throw new Error(error.message);
  return data as SeatingTableRow;
}

export async function updateTable(eventId: string, id: string, patch: Partial<z.infer<typeof tableInput>>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { error } = await supabase.from("seating_tables").update(tableInput.partial().parse(patch)).eq("id", id).eq("event_id", eventId);
  if (error) throw new Error(error.message);
}

export async function deleteTable(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  await supabase.from("seating_tables").delete().eq("id", id).eq("event_id", eventId);
}

const itemInput = z.object({
  kind: z.string().min(1).max(40), label: z.string().min(1).max(40),
  x: z.number(), y: z.number(), w: z.number().min(5).max(4000), h: z.number().min(5).max(4000), rotation: z.number().optional(),
});

export async function addItem(eventId: string, layoutId: string, input: z.infer<typeof itemInput>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { data, error } = await supabase.from("layout_items").insert({ ...itemInput.parse(input), layout_id: layoutId, event_id: eventId }).select("*").single();
  if (error) throw new Error(error.message);
  return data as LayoutItemRow;
}

export async function updateItem(eventId: string, id: string, patch: Partial<z.infer<typeof itemInput>>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { error } = await supabase.from("layout_items").update(itemInput.partial().parse(patch)).eq("id", id).eq("event_id", eventId);
  if (error) throw new Error(error.message);
}

export async function deleteItem(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  await supabase.from("layout_items").delete().eq("id", id).eq("event_id", eventId);
}

const layoutPatch = z.object({
  name: z.string().min(1).max(60).optional(),
  width: z.number().int().min(200).max(8000).optional(),
  height: z.number().int().min(200).max(8000).optional(),
  share_enabled: z.boolean().optional(),
  share_seating: z.boolean().optional(),
});

export async function updateLayout(eventId: string, layoutId: string, patch: z.infer<typeof layoutPatch>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { error } = await supabase.from("venue_layouts").update(layoutPatch.parse(patch)).eq("id", layoutId).eq("event_id", eventId);
  if (error) throw new Error(error.message);
}

/** Turning links off and on again issues a new link, so old ones stop working. */
export async function resetShareLink(eventId: string, layoutId: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const token = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
  const { error } = await supabase.from("venue_layouts").update({ share_token: token, share_enabled: false }).eq("id", layoutId).eq("event_id", eventId);
  if (error) throw new Error(error.message);
  return token;
}

/** Assign (tableId) or unassign (null) a guest. */
export async function assignGuest(eventId: string, layoutId: string, guestId: string, tableId: string | null, seatIndex: number | null) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  if (!tableId) {
    await supabase.from("seat_assignments").delete().eq("layout_id", layoutId).eq("guest_id", guestId);
    return;
  }
  const { error } = await supabase.from("seat_assignments").upsert({ layout_id: layoutId, guest_id: guestId, table_id: tableId, event_id: eventId, seat_index: seatIndex });
  if (error) throw new Error(error.message);
}

const bulk = z.array(z.object({ guest_id: z.string().uuid(), table_id: z.string().uuid(), seat_index: z.number().int().nullable() })).max(2000);

/** Save many seats at once (used by "Suggest seating" → Keep). */
export async function saveSeats(eventId: string, layoutId: string, seats: z.infer<typeof bulk>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const rows = bulk.parse(seats).map((s) => ({ ...s, layout_id: layoutId, event_id: eventId }));
  if (!rows.length) return;
  const { error } = await supabase.from("seat_assignments").upsert(rows);
  if (error) throw new Error(error.message);
  revalidatePath(`/dashboard/${eventId}`);
}

export async function clearSeats(eventId: string, layoutId: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  await supabase.from("seat_assignments").delete().eq("layout_id", layoutId).eq("event_id", eventId);
}

export async function addConstraint(eventId: string, kind: "together" | "apart", a: string, b: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  const { data, error } = await supabase.from("seating_constraints").insert({ event_id: eventId, kind, guest_a: a, guest_b: b }).select("*").single();
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteConstraint(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "seating" });
  await supabase.from("seating_constraints").delete().eq("id", id).eq("event_id", eventId);
}
