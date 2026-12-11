import { requireEvent } from "@/lib/auth";
import type { TaskRow } from "@/lib/types";
import { TaskBoard } from "./board";

export default async function TasksPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, canEdit } = await requireEvent(eventId, { area: "tasks" });
  const { data } = await supabase.from("tasks").select("*").eq("event_id", eventId).order("due_date", { nullsFirst: false }).order("created_at");
  return <TaskBoard eventId={eventId} canEdit={canEdit} tasks={(data ?? []) as TaskRow[]} />;
}
