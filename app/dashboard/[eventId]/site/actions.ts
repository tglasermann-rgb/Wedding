"use server";
import { revalidatePath } from "next/cache";
import { requireEvent } from "@/lib/auth";
import { sectionsSchema, type SiteSection } from "@/lib/site/schema";
import { styleSchema, TEMPLATES, type SiteStyle } from "@/lib/site/templates";

export async function saveSite(eventId: string, input: { templateId: string; published: boolean; sections: SiteSection[]; style: SiteStyle }) {
  const { supabase, event } = await requireEvent(eventId, { edit: true, area: "website" });
  const sec = sectionsSchema.safeParse(input.sections);
  const sty = styleSchema.safeParse(input.style);
  if (!sec.success || !sty.success) {
    const issue = (sec.error ?? sty.error)?.issues[0];
    return { ok: false, message: `Couldn't save: ${issue ? `${issue.path.join(".")} — ${issue.message}` : "some fields are invalid"}` };
  }
  const sections = sec.data, style = sty.data;
  if (!(input.templateId in TEMPLATES)) return { ok: false, message: "Unknown design — please pick one again." };
  const { error } = await supabase.from("event_sites").upsert({
    event_id: eventId, theme_id: input.templateId, style, published: input.published, sections, updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, message: `Couldn't save: ${error.message}` };
  revalidatePath(`/${event.slug}`);
  return { ok: true, message: "" };
}
