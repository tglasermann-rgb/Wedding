"use client";
import { useState, useTransition } from "react";
import { textOptInAction } from "@/app/[slug]/actions";
import { smsConsentText } from "@/lib/messaging/sms-text";
import type { RsvpData } from "./sections";

const inp = "w-full rounded-lg border border-[var(--line)] bg-transparent px-3 py-2 text-sm text-inherit placeholder:opacity-50";

/** "Get updates by text": optional sign-up with the consent wording carriers require. The box is never pre-ticked. */
export function TextUpdates({ slug, token, texts }: { slug: string; token: string; texts: NonNullable<RsvpData["texts"]> }) {
  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pending, start] = useTransition();
  const done = texts.signedUp || result?.ok;

  return (
    <div className="card mt-6 rounded-2xl !p-5">
      <div className="mb-1 text-lg font-medium">Get updates by text</div>
      {done ? (
        <p className="text-sm opacity-80">
          {result?.message ?? `You're signed up for text updates${texts.phoneEnding ? ` at the number ending in ${texts.phoneEnding}` : ""}. Reply STOP to any text to opt out.`}
        </p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => setResult(await textOptInAction(slug, token, phone, agreed)));
          }}
        >
          <p className="text-sm opacity-80">Optional. Leave your mobile number if you&rsquo;d like reminders and updates about the event by text.</p>
          <input className={inp} type="tel" inputMode="tel" autoComplete="tel" placeholder="Mobile number (US or Canada)" aria-label="Mobile number"
            value={phone} onChange={(e) => setPhone(e.target.value)} />
          <label className="flex items-start gap-2 text-xs leading-relaxed opacity-80">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 shrink-0" />
            <span>
              {smsConsentText(texts.hosts)}{" "}
              See our <a href="/terms" target="_blank" className="underline">Terms</a> and <a href="/privacy#sms" target="_blank" className="underline">Privacy Policy</a>.
            </span>
          </label>
          <button type="submit" disabled={pending || !phone.trim() || !agreed} className="btn disabled:opacity-50">
            {pending ? "Saving…" : "Text me updates"}
          </button>
          {result && !result.ok && <p className="text-sm text-red-700">{result.message}</p>}
        </form>
      )}
    </div>
  );
}
