"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/leads";

export async function setLeadStatus(id: string, status: LeadStatus) {
  const { supabase } = await requireAdmin();
  if (!LEAD_STATUSES.includes(status)) throw new Error("Unknown status");
  const { error } = await supabase.from("leads").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/leads");
  revalidatePath("/admin");
}

export async function saveLeadNotes(id: string, notes: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("leads").update({ notes: notes.trim().slice(0, 4000) || null }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/leads");
}

export async function deleteLead(id: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("leads").delete().eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin/leads");
  revalidatePath("/admin");
}
