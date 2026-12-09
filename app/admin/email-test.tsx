"use client";
import { useState, useTransition } from "react";
import { sendTestEmail } from "./actions";

export function EmailTest() {
  const [res, setRes] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" disabled={pending} onClick={() => start(async () => setRes(await sendTestEmail()))}
        className="rounded-full bg-white px-4 py-2 text-sm font-medium ring-1 ring-stone-200 hover:ring-stone-400 disabled:opacity-50">
        {pending ? "Sending…" : "Send test email"}
      </button>
      {res && <p className={`max-w-md text-right text-xs ${res.ok ? "text-emerald-700" : "text-red-700"}`}>{res.message}</p>}
    </div>
  );
}
