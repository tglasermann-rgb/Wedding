"use client";
import { useState } from "react";
import { ActionForm, type ActionState } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Input } from "@/components/ui";

const slugify = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['\u2019]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function NewEventForm({ action, types, appHost }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  types: { type: string; label: string; sessions: string[] }[];
  appHost: string;
}) {
  const [type, setType] = useState(types[0]?.type ?? "wedding");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const shownSlug = slugTouched ? slug : slugify(title);
  const preset = types.find((t) => t.type === type);

  return (
    <ActionForm action={action} className="space-y-6">
      <Section n={1} title="What are we celebrating?">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {types.map((t) => (
            <label key={t.type} className={`cursor-pointer rounded-2xl p-4 text-sm font-semibold ring-1 transition ${type === t.type ? "bg-aubergine text-linen ring-aubergine" : "bg-white ring-stone-200 hover:ring-stone-400"}`}>
              <input type="radio" name="type" value={t.type} checked={type === t.type} onChange={() => setType(t.type)} className="sr-only" />
              {t.label}
              <span className={`mt-1 block text-xs font-normal ${type === t.type ? "text-linen/70" : "text-stone-500"}`}>{t.sessions.join(" · ")}</span>
            </label>
          ))}
        </div>
      </Section>

      <Section n={2} title="The event">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title"><Input name="title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Anna & David’s wedding" /></Field>
          <Field label="Hosts" hint="Shown on the website and in messages"><Input name="hosts" placeholder="Anna & David" /></Field>
          <Field label="Date" hint="Can be set later"><Input name="event_date" type="date" /></Field>
          <Field label="Website address" hint="Lowercase letters, numbers and hyphens">
            <div className="flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-marigold focus-within:ring-2 focus-within:ring-marigold/30">
              <span className="shrink-0 pl-3 text-sm text-stone-400">{appHost}/</span>
              <input name="slug" required pattern="[a-z0-9][a-z0-9-]+[a-z0-9]" value={shownSlug}
                onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }}
                className="w-full min-w-0 bg-transparent py-2 pr-3 text-sm outline-none" placeholder="anna-and-david" />
            </div>
          </Field>
        </div>
      </Section>

      <Section n={3} title="Who runs it">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner email" hint="We create their login and show you the password once. Existing accounts keep theirs.">
            <Input name="owner_email" type="email" required placeholder="anna@example.com" />
          </Field>
        </div>
      </Section>

      <Section n={4} title="Plan & limits">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Max guests"><Input name="max_guests" type="number" min={1} defaultValue={300} /></Field>
          <Field label="Max messages"><Input name="max_messages" type="number" min={0} defaultValue={2000} /></Field>
          <label className="flex items-center gap-3 self-end rounded-xl bg-stone-50 px-3 py-2.5 text-sm">
            <input type="checkbox" name="activate" defaultChecked className="size-4 accent-[#2e1f3a]" />
            <span><b>Activate now</b><span className="block text-xs text-stone-500">Drafts can&rsquo;t send messages</span></span>
          </label>
        </div>
      </Section>

      <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-linen p-5 ring-1 ring-stone-200">
        <div className="min-w-0 flex-1 text-sm text-stone-600">
          We&rsquo;ll set up {preset?.sessions.join(" and ").toLowerCase() || "the sessions"}, a website from the {preset?.label.toLowerCase()} template, a floor plan and starter messages.
        </div>
        <SubmitButton pendingText="Creating…" className="px-7 py-3">Create event</SubmitButton>
      </div>
    </ActionForm>
  );
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 font-display text-lg font-semibold tracking-tight">
        <span className="grid size-7 place-items-center rounded-full bg-marigold text-sm font-bold text-aubergine">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}
