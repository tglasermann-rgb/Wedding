import { requireEvent } from "@/lib/auth";
import { loadSessions } from "@/lib/data";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Card, Field, Input, Select } from "@/components/ui";
import { BillingCard } from "./billing-card";
import { TeamCard } from "./team-card";
import { ViewerCard } from "./viewer-card";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadTeam } from "@/lib/team";
import { addQuestion, deleteQuestion, deleteSession, saveSession, updateEvent } from "./actions";
import { allTimeZones, safeTimeZone } from "@/lib/timezone";

function toLocalInput(iso: string | null, tz: string) {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(iso)).reduce<Record<string, string>>((a, x) => ((a[x.type] = x.value), a), {});
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export default async function SettingsPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const { supabase, user, event, canEdit, role, isOwner } = await requireEvent(eventId, { area: "settings" });
  const [sessions, { data: questions }, { data: members }, team, { data: listed }] = await Promise.all([
    loadSessions(supabase, eventId),
    supabase.from("rsvp_questions").select("*").eq("event_id", eventId).order("sort"),
    supabase.from("event_members").select("user_id, role").eq("event_id", eventId),
    isOwner ? loadTeam(createAdminClient(), eventId) : Promise.resolve(null),
    supabase.from("session_invites").select("session_id").eq("event_id", eventId),
  ]);
  const chosen = (id: string) => (listed ?? []).filter((r) => r.session_id === id).length;

  return (
    <div className="space-y-6">
    <BillingCard supabase={supabase} eventId={eventId} isOwner={role === "owner"} hasDate={!!event.event_date} />
    <fieldset disabled={!canEdit} className="grid gap-6 lg:grid-cols-2">
      <Card title="Event details">
        <ActionForm action={updateEvent.bind(null, eventId)} className="space-y-3">
          <Field label="Title"><Input name="title" defaultValue={event.title} required /></Field>
          <Field label="Hosts / couple"><Input name="hosts" defaultValue={event.hosts ?? ""} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><Input type="date" name="event_date" defaultValue={event.event_date ?? ""} /></Field>
            <Field label="RSVP deadline"><Input type="date" name="rsvp_deadline" defaultValue={event.rsvp_deadline ?? ""} /></Field>
            <Field label="Final head count due" hint="When the caterer needs your number"><Input type="date" name="final_count_due" defaultValue={event.final_count_due ?? ""} /></Field>
          </div>
          <Field label="Time zone" hint="Where the event happens; times on your website and invitations use it.">
            <Select name="timezone" defaultValue={safeTimeZone(event.timezone)}>
              {allTimeZones().map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
            </Select>
          </Field>
          <SubmitButton>Save</SubmitButton>
        </ActionForm>
      </Card>

      <Card title="Events">
        <div className="space-y-4">
          {[...sessions, null].map((s) => (
            <details key={s?.id ?? "new"} open={!s && sessions.length === 0} className="rounded-lg border border-stone-200 p-3">
              <summary className="cursor-pointer text-sm font-medium">
                {s ? s.name : "+ Add an event (Shabbat dinner, welcome party, ceremony…)"}
                {s && !s.invite_all && <span className="ml-2 text-xs font-normal text-stone-500">· {chosen(s.id)} {chosen(s.id) === 1 ? "guest" : "guests"} invited</span>}
              </summary>
              <ActionForm action={saveSession.bind(null, eventId)} className="mt-3 space-y-2">
                <input type="hidden" name="id" value={s?.id ?? ""} />
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Name"><Input name="name" required defaultValue={s?.name} /></Field>
                  <Field label="Date and time"><Input type="datetime-local" name="starts_at" defaultValue={toLocalInput(s?.starts_at ?? null, safeTimeZone(event.timezone))} /></Field>
                  <Field label="Venue"><Input name="venue_name" defaultValue={s?.venue_name ?? ""} /></Field>
                  <Field label="Order"><Input type="number" name="sort" defaultValue={s?.sort ?? sessions.length} /></Field>
                </div>
                <Field label="Address"><Input name="address" defaultValue={s?.address ?? ""} /></Field>
                <Field label="Google Maps / Waze link"><Input name="map_url" defaultValue={s?.map_url ?? ""} /></Field>
                <Field label="Dress code" hint="Shown on the website under this event. Leave empty to hide it."><Input name="dress_code" placeholder="Black tie, cocktail, all white…" defaultValue={s?.dress_code ?? ""} /></Field>
                <Field label="Who’s invited" hint="For chosen guests, tick this event on each invitation in Guests. Only they see it on the website and in their RSVP.">
                  <Select name="invite_all" defaultValue={s && !s.invite_all ? "chosen" : "all"}>
                    <option value="all">Everyone on the guest list</option>
                    <option value="chosen">Only guests I choose</option>
                  </Select>
                </Field>
                {s && !s.invite_all && chosen(s.id) === 0 && <p className="text-xs text-marigold-dark">Nobody is invited to this event yet.</p>}
                <div className="flex gap-2">
                  <SubmitButton size="sm">Save</SubmitButton>
                  {s && <button formAction={async () => { "use server"; await deleteSession(eventId, s.id); }} className="text-xs text-red-700 underline">Delete</button>}
                </div>
              </ActionForm>
            </details>
          ))}
        </div>
      </Card>

      <Card title="RSVP questions">
        <ul className="mb-3 space-y-1 text-sm">
          {(questions ?? []).map((q) => (
            <li key={q.id} className="flex justify-between">
              <span>{q.label} {q.options.length > 0 && <span className="text-xs text-stone-500">({q.options.join(" / ")})</span>}</span>
              <form action={deleteQuestion.bind(null, eventId, q.id)}><button className="text-xs text-red-700">✕</button></form>
            </li>
          ))}
        </ul>
        <ActionForm action={addQuestion.bind(null, eventId)} className="space-y-2">
          <Field label="Question"><Input name="label" placeholder="Will you need a shuttle from the hotel?" /></Field>
          <Field label="Options" hint="comma-separated; leave empty for a free-text answer"><Input name="options" placeholder="Yes, No" /></Field>
          <SubmitButton size="sm" variant="secondary">Add</SubmitButton>
        </ActionForm>
      </Card>

    </fieldset>
    {team ? <TeamCard eventId={eventId} me={user.id} team={team} /> : (
      <Card title="Team">
        <p className="text-sm text-stone-600">{members?.length ?? 0} people have access to this event. Only the hosts can add people or change what they can see.</p>
      </Card>
    )}
    {isOwner && <ViewerCard eventId={eventId} initialUrl={event.viewer_token ? `${env.appUrl()}/v/${event.viewer_token}` : null} />}
    </div>
  );
}
