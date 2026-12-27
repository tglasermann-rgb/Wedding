"use client";

import { useState, useTransition } from "react";
import { Button, Card } from "@/components/ui";
import { setViewerLink } from "./actions";

/** Hosts give this view-only link to parents: RSVP counts, a searchable yes / no / no-answer list, latest replies. */
export function ViewerCard({ eventId, initialUrl }: { eventId: string; initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (on: boolean) => start(async () => {
    setError(null);
    try { setUrl(await setViewerLink(eventId, on)); setCopied(false); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong"); }
  });
  const copy = async () => { if (!url) return; await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  return (
    <Card title="View-only RSVP link">
      <p className="text-sm text-stone-600">
        For parents or family: they see who’s coming, who can’t make it and who hasn’t answered, with a search box and the latest replies. No sign-in. They can’t change anything, and emails, phone numbers and personal RSVP links are never shown.
      </p>
      {url ? (
        <div className="mt-4 space-y-3">
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm" />
            <Button type="button" size="sm" onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={url} target="_blank" rel="noreferrer" className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-medium hover:bg-stone-50">Open</a>
            <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => run(true)}>New link</Button>
            <Button type="button" size="sm" variant="danger" disabled={pending} onClick={() => run(false)}>Turn off</Button>
          </div>
          <p className="text-xs text-stone-500">Anyone with the link can see the list. “New link” and “Turn off” stop the old link working.</p>
        </div>
      ) : (
        <Button type="button" className="mt-4" disabled={pending} onClick={() => run(true)}>Create link</Button>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </Card>
  );
}
