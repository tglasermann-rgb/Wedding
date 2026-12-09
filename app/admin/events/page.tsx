import { requireAdmin } from "@/lib/auth";
import { loadConsole } from "@/lib/admin/data";
import { EVENT_TYPES } from "@/lib/event-types";
import { setEventStatus } from "../actions";
import { EventsList } from "./events-list";

export default async function AdminEventsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { supabase } = await requireAdmin();
  const [{ events }, { status }] = await Promise.all([loadConsole(supabase), searchParams]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl font-bold tracking-tight">Events</h1>
        <p className="mt-1 text-stone-500">Every celebration on the platform. Open any dashboard to see exactly what the client sees.</p>
      </header>
      <EventsList
        events={events}
        types={Object.values(EVENT_TYPES).map((t) => ({ type: t.type, label: t.label }))}
        initialStatus={status}
        setStatus={setEventStatus}
      />
    </div>
  );
}
