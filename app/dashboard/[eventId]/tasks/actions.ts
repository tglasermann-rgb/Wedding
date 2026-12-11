"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireEvent } from "@/lib/auth";
import { CHECKLIST, dueDateFor } from "@/lib/planner";

const done = (id: string) => { revalidatePath(`/dashboard/${id}/tasks`); revalidatePath(`/dashboard/${id}`); };
const task = z.object({
  title: z.string().trim().min(1).max(200),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  assignee: z.string().max(80).nullable(),
  category: z.string().max(40).nullable(),
  notes: z.string().max(2000).nullable(),
});

export async function saveTask(eventId: string, id: string | null, input: z.input<typeof task>) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "tasks" });
  const data = task.parse(input);
  const { error } = id
    ? await supabase.from("tasks").update(data).eq("id", id).eq("event_id", eventId)
    : await supabase.from("tasks").insert({ ...data, event_id: eventId });
  if (error) throw new Error(error.message);
  done(eventId);
}

export async function toggleTask(eventId: string, id: string, isDone: boolean) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "tasks" });
  await supabase.from("tasks").update({ done_at: isDone ? new Date().toISOString() : null }).eq("id", id).eq("event_id", eventId);
  done(eventId);
}

export async function deleteTask(eventId: string, id: string) {
  const { supabase } = await requireEvent(eventId, { edit: true, area: "tasks" });
  await supabase.from("tasks").delete().eq("id", id).eq("event_id", eventId);
  done(eventId);
}

export async function addChecklist(eventId: string) {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "tasks" });
  const today = new Date().toISOString().slice(0, 10);
  await supabase.from("tasks").insert(CHECKLIST.map((c) => ({
    event_id: eventId, title: c.title, category: c.category,
    due_date: event.event_date ? (() => { const d = dueDateFor(event.event_date!, c.monthsBefore); return d < today && c.monthsBefore > 0 ? today : d; })() : null,
  })));
  done(eventId);
}
