import { requireEvent } from "@/lib/auth";
import { invitationSchema } from "@/lib/invitation";
import { loadInvitation, siteLogo } from "@/lib/invitation-data";
import { InvitationEditor } from "./editor";

export const metadata = { title: "Invitation" };

export default async function InvitationPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, user, event, canEdit } = await requireEvent(eventId, { area: "invitation" });
  const [{ data: site }, { data: households }] = await Promise.all([
    supabase.from("event_sites").select("invitation,style").eq("event_id", eventId).maybeSingle(),
    supabase.from("households").select("name,token").eq("event_id", eventId).order("created_at").limit(2000),
  ]);
  const hh = households?.[0];
  const d = await loadInvitation(supabase, { eventId }, hh?.token);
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
      invitations={(households ?? []).map((h) => ({ token: h.token, name: h.name }))}
      siteLogoUrl={siteLogo(site?.style)}
    />
  );
}
