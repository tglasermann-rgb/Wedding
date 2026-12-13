"use client";
import Papa from "papaparse";
import { useMemo, useState, useTransition } from "react";
import { eventsFor, groupHouseholds, mapImportRows, matchEvents, type ImportResult } from "@/lib/guests/import";
import { Button } from "@/components/ui";
import { importGuests } from "./actions";

export function CsvImport({ eventId, events = [] }: { eventId: string; events?: { id: string; name: string; inviteAll: boolean }[] }) {
  const [res, setRes] = useState<ImportResult | null>(null);
  // What the "events" column will do: people per event with a guest list, and names that match no event.
  const preview = useMemo(() => {
    if (!res || !events.length) return null;
    const per = new Map<string, number>();
    const unknown = new Set<string>();
    let listed = false;
    for (const h of groupHouseholds(res.rows)) for (const g of h.guests) {
      const names = eventsFor(g, h);
      if (names.length) listed = true;
      const m = matchEvents(names, events);
      m.unknown.forEach((u) => unknown.add(u));
      for (const id of m.ids) per.set(id, (per.get(id) ?? 0) + 1);
    }
    return listed ? { per, unknown: [...unknown] } : null;
  }, [res, events]);
  const [msg, setMsg] = useState<{ ok?: boolean; message?: string } | null>(null);
  const [pending, start] = useTransition();

  function onFile(f: File) {
    setMsg(null);
    Papa.parse<Record<string, string>>(f, { header: true, skipEmptyLines: true, complete: (r) => setRes(mapImportRows(r.data)) });
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-stone-600">
        Recognized columns: <b>household</b>, <b>first name</b>, last name, email, phone, side, tags, child, plus ones{events.length > 1 && <>, <b>events</b></>}. From Excel, use “Save as CSV”.
      </p>
      {events.length > 1 && (
        <p className="text-xs text-stone-500">
          <b>events</b>: the events each person is invited to, separated by commas — e.g. “{events.map((e) => e.name).slice(0, 2).join(", ")}”, or “all”.
          Fill it on one row of an invitation and the rest of it follows. Leave it empty for events open to everyone.
        </p>
      )}
      <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      {res && (
        <div className="rounded-lg bg-stone-50 p-3">
          <p><b>{res.rows.length}</b> people ready to import.</p>
          {preview && (
            <ul className="mt-2 space-y-0.5 text-xs text-stone-600">
              {events.filter((e) => !e.inviteAll).map((e) => <li key={e.id}>{e.name}: <b>{preview.per.get(e.id) ?? 0}</b> {preview.per.get(e.id) === 1 ? "person" : "people"} invited</li>)}
              {preview.unknown.length > 0 && <li className="text-amber-800">Not an event here, ignored: {preview.unknown.join(", ")}</li>}
            </ul>
          )}
          {res.errors.length > 0 && (
            <ul className="mt-2 max-h-28 overflow-auto text-xs text-amber-800">
              {res.errors.map((e, i) => <li key={i}>Line {e.line}: {e.message}</li>)}
            </ul>
          )}
          <Button className="mt-3" disabled={pending || !res.rows.length}
            onClick={() => start(async () => { setMsg(await importGuests(eventId, res.rows)); setRes(null); })}>
            {pending ? "Importing…" : "Import"}
          </Button>
        </div>
      )}
      {msg?.message && <p className={msg.ok ? "text-emerald-700" : "text-red-700"}>{msg.message}</p>}
    </div>
  );
}
