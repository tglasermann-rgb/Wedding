"use client";

import { useState, useTransition } from "react";
import { LEAD_STATUSES, LEAD_STATUS_LABELS, type LeadRow, type LeadStatus } from "@/lib/leads";
import { deleteLead, saveLeadNotes, setLeadStatus } from "./actions";

const TONE: Record<LeadStatus, string> = {
  new: "bg-marigold text-aubergine",
  contacted: "bg-sky-100 text-sky-800",
  won: "bg-olive/20 text-olive",
  lost: "bg-stone-200 text-stone-600",
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 1)} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

export function LeadCard({ lead, typeLabel }: { lead: LeadRow; typeLabel: string | null }) {
  const [pending, start] = useTransition();
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saved, setSaved] = useState(false);
  const wa = lead.phone ? `https://wa.me/${lead.phone.replace(/[^\d]/g, "")}` : null;
  const date = lead.event_date ? new Date(lead.event_date + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null;

  return (
    <article className={`rounded-3xl border bg-white p-5 shadow-sm transition ${lead.status === "new" ? "border-marigold/60 ring-2 ring-marigold/20" : "border-stone-200"} ${pending ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold">{lead.name}</h2>
          <p className="text-xs text-stone-500">{ago(lead.created_at)}{lead.source ? ` · from ${lead.source}` : ""}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${TONE[lead.status]}`}>{LEAD_STATUS_LABELS[lead.status]}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {typeLabel && <span className="rounded-full bg-stone-100 px-3 py-1">{typeLabel}</span>}
        {date && <span className="rounded-full bg-stone-100 px-3 py-1">{date}</span>}
        {lead.guest_count != null && <span className="rounded-full bg-stone-100 px-3 py-1">{lead.guest_count} guests</span>}
      </div>

      {lead.message && <p className="mt-4 whitespace-pre-wrap rounded-2xl bg-linen px-4 py-3 text-sm text-stone-700">{lead.message}</p>}

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <a href={`mailto:${lead.email}?subject=${encodeURIComponent("Your Celebrate page")}`} className="rounded-full bg-aubergine px-4 py-2 font-semibold text-linen">Email {lead.email}</a>
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="rounded-full bg-olive px-4 py-2 font-semibold text-white">WhatsApp</a>}
        {lead.phone && <a href={`tel:${lead.phone}`} className="rounded-full px-4 py-2 font-medium text-stone-600 ring-1 ring-stone-200">{lead.phone}</a>}
      </div>

      <div className="mt-4">
        <textarea
          value={notes}
          onChange={(e) => { setNotes(e.target.value); setSaved(false); }}
          onBlur={() => notes !== (lead.notes ?? "") && start(async () => { await saveLeadNotes(lead.id, notes); setSaved(true); })}
          rows={2}
          placeholder="Private notes…"
          className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm outline-none focus:border-marigold focus:bg-white"
        />
        {saved && <p className="text-xs text-olive">Saved</p>}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-3 text-sm">
        <span className="mr-1 text-xs text-stone-400">Mark as</span>
        {LEAD_STATUSES.filter((s) => s !== lead.status).map((s) => (
          <button key={s} disabled={pending} onClick={() => start(() => setLeadStatus(lead.id, s))} className="rounded-full px-3 py-1 font-medium text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100">
            {LEAD_STATUS_LABELS[s]}
          </button>
        ))}
        <button
          disabled={pending}
          onClick={() => confirm(`Delete the request from ${lead.name}?`) && start(() => deleteLead(lead.id))}
          className="ml-auto rounded-full px-3 py-1 text-xs text-red-600 hover:bg-red-50"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
