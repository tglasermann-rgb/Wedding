import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { EVENT_TYPE_OPTIONS, EVENT_TYPES } from "@/lib/event-types";
import { Icon } from "@/components/icons";
import { createEvent } from "../../actions";
import { NewEventForm } from "./new-event-form";

export default async function NewEventPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/admin/events" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-aubergine">
        <Icon name="chevron" width={16} height={16} className="rotate-180" /> Events
      </Link>
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight">New event</h1>
        <p className="mt-1 text-stone-500">For a client who has paid. Takes about a minute.</p>
      </header>
      <NewEventForm
        action={createEvent}
        appHost={env.appUrl().replace(/^https?:\/\//, "")}
        types={EVENT_TYPE_OPTIONS.map((o) => ({ type: o.value, label: o.label, sessions: EVENT_TYPES[o.value].defaultSessions }))}
      />
    </div>
  );
}
