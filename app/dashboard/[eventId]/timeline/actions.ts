"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { SAMPLE_DAY } from "@/lib/planner";

const item = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  start_time: z.string().regex(/^\d{2}:\d{2}/),
  end_time: z.string().regex(/^\d{2}:\d{2}/).nullable(),
  title: z.string().trim().min(1).max(120),
  notes: z.string().max(2000).nullable(),
  location: z.string().max(200).nullable(),
  people: z.string().max(200).nullable(),
});
export type TimelineInput = z.infer<typeof item>;
const done = (id: string) => { revalidatePath(`/dashboard/${id}/timeline`); revalidatePath(`/dashboard/${id}`); };

export async function saveTimelineItem(eventId: string, id: string | null, input: TimelineInput) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "timeline" });
  const data = item.parse(input);
  const { error } = id
    ? await supabase.from("timeline_items").update(data).eq("id", id).eq("event_id", eventId)
    : await supabase.from("timeline_items").insert({ ...data, event_id: eventId });
  if (error) throw new Error(error.message);
  done(eventId);
}

export async function deleteTimelineItem(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "timeline" });
  await supabase.from("timeline_items").delete().eq("id", id).eq("event_id", eventId);
  done(eventId);
}

export async function addSampleDay(eventId: string) {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "timeline" });
  await supabase.from("timeline_items").insert(SAMPLE_DAY.map((s) => ({
    event_id: eventId, day: event.event_date, start_time: s.start, end_time: s.end ?? null, title: s.title, notes: s.notes ?? null, people: s.people ?? null,
  })));
  done(eventId);
}
