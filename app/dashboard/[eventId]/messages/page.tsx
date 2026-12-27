import { requireEvent } from "@/lib/auth";
import { invitationDates } from "@/lib/invitation-dates";
import { loadSessions } from "@/lib/data";
import { env } from "@/lib/env";
import { AVAILABLE_VARS } from "@/lib/messaging/render-template";
import { STATUS_LABELS } from "@/lib/messaging/status";
import type { MessageStatus, TemplateRow } from "@/lib/types";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Card, Empty, Field, Input, Select, Textarea } from "@/components/ui";
import { AudienceFields } from "./audience-fields";
import { Composer } from "./composer";
import { cancelCampaign, createAutomation, createCampaign, deleteTemplate, retryFailed, saveTemplate, toggleAutomation } from "./actions";

export default async function MessagesPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<{ status?: string; channel?: string; show?: string }> }) {
  const { eventId } = await params;
  const filter = await searchParams;
  const { supabase, canEdit, event, user } = await requireEvent(eventId, { area: "messages" });
  const shown = Math.min(Math.max(Number(filter.show) || 25, 25), 500);
  let mq = supabase.from("messages")
    .select("id,channel,to_address,status,error,queued_at,sent_at,delivered_at,opened_at,clicked_at,replied_at,guest:guests(first_name,last_name),campaign:campaigns(name),automation:automations(name)")
    .eq("event_id", eventId).order("queued_at", { ascending: false }).limit(shown + 1);
  if (filter.status) mq = mq.eq("status", filter.status);
  if (filter.channel) mq = mq.eq("channel", filter.channel);
  const [sessions, { data: templates }, { data: campaigns }, { data: automations }, { data: messages }, { data: households }] = await Promise.all([
    loadSessions(supabase, eventId),
    supabase.from("message_templates").select("*").eq("event_id", eventId).order("created_at"),
    supabase.from("campaigns").select("*, template:message_templates(name,channel)").eq("event_id", eventId).order("created_at", { ascending: false }),
    supabase.from("automations").select("*, template:message_templates(name,channel)").eq("event_id", eventId).order("days_before", { ascending: false }),
    mq,
    supabase.from("households").select("id,name,token").eq("event_id", eventId).order("created_at").limit(2000),
  ]);
  const { data: sampleGuest } = await supabase.from("guests").select("first_name,last_name,household:households(name,token)").eq("event_id", eventId).eq("is_child", false).order("created_at").limit(1).maybeSingle();
  const hh = sampleGuest?.household as unknown as { name: string; token: string } | null;
  const app = env.appUrl();
  const sample: Record<string, string> = {
    first_name: sampleGuest?.first_name ?? "Martha",
    last_name: sampleGuest?.last_name ?? "",
    household: hh?.name ?? "The Ruiz family",
    event_title: event.title,
    hosts: event.hosts ?? event.title,
    // The preview shows the whole celebration; each invitation gets the dates of its own events.
    event_date: invitationDates(event, sessions).short,
    rsvp_link: `${app}/${event.slug}?i=${hh?.token ?? "…"}`,
    site_link: `${app}/${event.slug}`,
    invite_link: `${app}/${event.slug}/invite?i=${hh?.token ?? "…"}`,
    // For text messages: the short /i and /r links use the token (same length for every invitation).
    token: hh?.token ?? "x".repeat(24),
  };
  const tpls = (templates ?? []) as TemplateRow[];
  const providers = { email: env.sender() ? "Sender" : "test mode (console)", whatsapp: env.whatsapp() ? "Cloud API" : "not configured" };
  const hasMore = (messages ?? []).length > shown;
  const rows = (messages ?? []).slice(0, shown);
  const short = (d: string | null) => (d ? new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "");
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }) : "");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Messages</h1>
          <p className="mt-1 text-stone-500">Invitations, reminders and thank-yous by WhatsApp and email.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-medium">
          <span className={`rounded-full px-3 py-1 ${env.sender() ? "bg-olive/15 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>Email · {env.sender() ? "connected" : "not connected yet"}</span>
          <span className={`rounded-full px-3 py-1 ${env.whatsapp() ? "bg-olive/15 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>WhatsApp · {providers.whatsapp === "Cloud API" ? "connected" : "not connected yet"}</span>
          <span className={`rounded-full px-3 py-1 ${env.twilio() ? "bg-olive/15 text-emerald-800" : "bg-stone-200 text-stone-600"}`}>Text (SMS) · {env.twilio() ? "connected" : "not connected yet"}</span>
        </div>
      </header>

      {canEdit && <Composer eventId={eventId} sessions={sessions} sample={sample} sendingEnabled={event.status === "active"} waAuto={!!env.whatsapp()} smsReady={!!env.twilio()} envelopePreview={`/api/envelope/${event.slug}${hh?.token ? `?i=${hh.token}` : ""}`} myEmail={user.email ?? ""} invitations={(households ?? []).map((h) => ({ id: h.id, token: h.token, name: h.name }))} />}

      {canEdit && (
        <details className="group rounded-3xl border border-stone-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-semibold [&::-webkit-details-marker]:hidden">
            Saved templates & automatic reminders
            <span className="text-stone-400 transition group-open:rotate-90">›</span>
          </summary>
        <div className="grid gap-6 border-t border-stone-100 p-6 lg:grid-cols-2">
          <Card title="Send or schedule">
            {tpls.length === 0 ? <Empty>Create a template first.</Empty> : (
              <ActionForm action={createCampaign.bind(null, eventId)} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Template">
                    <Select name="templateId" required>{tpls.map((t) => <option key={t.id} value={t.id}>{t.channel === "email" ? "✉" : "WA"} · {t.name}</option>)}</Select>
                  </Field>
                  <Field label="Send name"><Input name="name" placeholder="First invitation" /></Field>
                </div>
                <AudienceFields sessions={sessions} />
                <Field label="Schedule (optional)" hint="Leave empty to send now"><Input type="datetime-local" name="scheduled_at" /></Field>
                <SubmitButton pendingText="Sending…">Send</SubmitButton>
              </ActionForm>
            )}
          </Card>

          <Card title="Automatic reminders">
            <ul className="mb-4 space-y-2 text-sm">
              {(automations ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between rounded-lg border border-stone-200 p-2">
                  <span><b>{a.name}</b> — {a.days_before} days before · {a.template?.name}{a.last_run_at && <span className="text-xs text-stone-500"> (last ran {fmt(a.last_run_at)})</span>}</span>
                  <form action={toggleAutomation.bind(null, eventId, a.id, !a.enabled)}>
                    <button className="text-xs underline">{a.enabled ? "Pause" : "Turn on"}</button>
                  </form>
                </li>
              ))}
            </ul>
            {tpls.length > 0 && (
              <ActionForm action={createAutomation.bind(null, eventId)} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <Field label="Name"><Input name="name" defaultValue="Reminder" /></Field>
                  <Field label="Days before"><Input name="days_before" type="number" min={0} defaultValue={30} /></Field>
                  <Field label="Template"><Select name="templateId">{tpls.map((t) => <option key={t.id} value={t.id}>{t.channel === "email" ? "✉" : "WA"} · {t.name}</option>)}</Select></Field>
                </div>
                <AudienceFields sessions={sessions} defaultRsvp={["pending", "maybe"]} />
                <SubmitButton variant="secondary">Create reminder</SubmitButton>
              </ActionForm>
            )}
          </Card>
        </div>
        <div className="border-t border-stone-100 p-6">
        <Card title="Templates">
        <div className="grid gap-4 lg:grid-cols-2">
          {tpls.map((t) => (
            <details key={t.id} className="rounded-lg border border-stone-200 p-3">
              <summary className="cursor-pointer text-sm"><Badge tone={t.channel === "email" ? "sent" : "replied"}>{t.channel === "email" ? "Email" : "WhatsApp"}</Badge> <b>{t.name}</b></summary>
              <TemplateForm eventId={eventId} t={t} canEdit={canEdit} />
            </details>
          ))}
          {canEdit && (
            <details className="rounded-lg border border-dashed border-stone-300 p-3">
              <summary className="cursor-pointer text-sm font-medium">+ New template</summary>
              <TemplateForm eventId={eventId} canEdit />
            </details>
          )}
        </div>
        <p className="mt-3 text-xs text-stone-500">
          Variables: {AVAILABLE_VARS.map((v) => `{{${v}}}`).join(" ")}. For WhatsApp, the template approved in Meta must use {"{{1}}, {{2}}…"} in the same order the variables appear here, with “Yes / No / Maybe” quick-reply buttons.
        </p>
      </Card>
        </div>
        </details>
      )}

      {(campaigns ?? []).length > 0 && (
        <Card title="Sends">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-stone-100">
              {(campaigns ?? []).map((c) => (
                <tr key={c.id}>
                  <td className="py-1.5">{c.name}</td><td>{c.template?.name}</td>
                  <td>{c.scheduled_at ? fmt(c.scheduled_at) : fmt(c.created_at)}</td>
                  <td><Badge tone={c.status === "done" ? "sent" : c.status === "cancelled" ? "failed" : "queued"}>{c.status}</Badge></td>
                  <td className="text-right">{c.status === "scheduled" && canEdit && <form action={cancelCampaign.bind(null, eventId, c.id)}><button className="text-xs underline">Cancel</button></form>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Card
        title="Message history"
        actions={
          <div className="flex items-center gap-2 text-sm">
            <form className="flex gap-2">
              <Select name="channel" defaultValue={filter.channel ?? ""} className="w-32"><option value="">Channel</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="sms">Text (SMS)</option></Select>
              <Select name="status" defaultValue={filter.status ?? ""} className="w-36">
                <option value="">Status</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
              <button className="underline">Filter</button>
            </form>
            {canEdit && <form action={retryFailed.bind(null, eventId)}><button className="underline">Retry failed</button></form>}
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs uppercase text-stone-500"><tr><th className="py-2">Guest</th><th>Channel</th><th>Source</th><th>Status</th><th className="text-right">Last update</th></tr></thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((m) => {
                const g = m.guest as unknown as { first_name: string; last_name: string | null } | null;
                const origin = (m.campaign as unknown as { name: string } | null)?.name ?? (m.automation as unknown as { name: string } | null)?.name ?? "";
                const last = m.replied_at ?? m.opened_at ?? m.delivered_at ?? m.sent_at ?? m.queued_at;
                return (
                  <tr key={m.id} className="align-top">
                    <td className="py-2"><div className="font-medium">{g?.first_name} {g?.last_name}</div><div className="text-xs text-stone-500">{m.to_address}</div></td>
                    <td className="py-2 whitespace-nowrap">{m.channel === "email" ? "Email" : "WhatsApp"}</td>
                    <td className="py-2 text-xs text-stone-600">{origin}</td>
                    <td className="py-2"><Badge tone={m.status}>{STATUS_LABELS[m.status as MessageStatus]}</Badge>{m.error && <div className="mt-0.5 text-xs text-red-700">{m.error}</div>}</td>
                    <td className="py-2 whitespace-nowrap text-right text-xs text-stone-500">{short(last)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && <p className="py-6 text-center text-sm text-stone-500">No messages yet.</p>}
          {hasMore && (
            <div className="pt-4 text-center">
              <a className="text-sm font-medium text-marigold-dark underline" href={`?${new URLSearchParams({ ...(filter.channel ? { channel: filter.channel } : {}), ...(filter.status ? { status: filter.status } : {}), show: String(shown + 50) })}`}>Show more</a>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function TemplateForm({ eventId, t, canEdit }: { eventId: string; t?: TemplateRow; canEdit: boolean }) {
  return (
    <ActionForm action={saveTemplate.bind(null, eventId)} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={t?.id ?? ""} />
      <div className="grid grid-cols-2 gap-2">
        <Field label="Channel"><Select name="channel" defaultValue={t?.channel ?? "email"}><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="sms">Text (SMS)</option></Select></Field>
        <Field label="Name"><Input name="name" required defaultValue={t?.name} /></Field>
      </div>
      <Field label="Subject (email)"><Input name="subject" defaultValue={t?.subject ?? ""} /></Field>
      <Field label="Message"><Textarea name="body" required defaultValue={t?.body} rows={5} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Approved Meta template name (WhatsApp)"><Input name="wa_template_name" defaultValue={t?.wa_template_name ?? ""} /></Field>
        <Field label="WhatsApp language"><Input name="wa_language" defaultValue={t?.wa_language ?? "en_US"} /></Field>
      </div>
      {canEdit && (
        <div className="flex gap-2">
          <SubmitButton size="sm">Save</SubmitButton>
          {t && <button formAction={async () => { "use server"; await deleteTemplate(eventId, t.id); }} className="text-xs text-red-700 underline">Delete</button>}
        </div>
      )}
    </ActionForm>
  );
}
