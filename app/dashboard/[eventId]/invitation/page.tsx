import { requireEvent } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { invitationSchema } from "@/lib/invitation";
import { loadInvitation, siteLogo } from "@/lib/invitation-data";
import { InvitationEditor } from "./editor";

export const metadata = { title: "Invitation" };

export default async function InvitationPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, user, event, canEdit } = await requireEvent(eventId, { area: "invitation" });
  const [{ data: site }, { data: hh }] = await Promise.all([
    supabase.from("event_sites").select("invitation,style").eq("event_id", eventId).maybeSingle(),
    // The preview uses the first household as a sample guest. Members with only invitation access
    // can't read the guest list, so this one lookup goes through the service role (event access checked above).
    createAdminClient().from("households").select("name,token").eq("event_id", eventId).order("created_at").limit(1).maybeSingle(),
  ]);
  const d = await loadInvitation(createAdminClient(), { eventId }, hh?.token);
  const parsed = invitationSchema.safeParse(site?.invitation ?? {});
  return (
    <InvitationEditor
      eventId={eventId}
      canEdit={canEdit}
      ev={{ type: event.type, hosts: event.hosts, title: event.title, slug: event.slug }}
      initial={parsed.success ? parsed.data : {}}
      data={{ ...d!.data, guestName: hh?.name ?? "The Smith family" }}
      previewUrl={`/${event.slug}/invite${hh?.token ? `?i=${hh.token}` : ""}`}
      sitePublished={d?.sitePublished ?? false}
      myEmail={user.email ?? ""}
      siteLogoUrl={siteLogo(site?.style)}
    />
  );
}
