"use server";
import { revalidatePath } from "next/cache";
import { requireEvent } from "@/lib/auth";
import { sectionsSchema, type SiteSection } from "@/lib/site/schema";
import { styleSchema, TEMPLATES, type SiteStyle } from "@/lib/site/templates";

export async function saveSite(eventId: string, input: { templateId: string; published: boolean; sections: SiteSection[]; style: SiteStyle }) {
  const { supabase, event } = await requireEvent(eventId, { edit: true });
  const sections = sectionsSchema.parse(input.sections);
  const style = styleSchema.parse(input.style);
  if (!(input.templateId in TEMPLATES)) throw new Error("Invalid template");
  const { error } = await supabase.from("event_sites").upsert({
    event_id: eventId, theme_id: input.templateId, style, published: input.published, sections, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/${event.slug}`);
  return { ok: true };
}
