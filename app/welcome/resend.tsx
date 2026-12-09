"use client";

import { useActionState } from "react";
import { resendLogin, type ResendState } from "./actions";

export function ResendLink({ sessionId }: { sessionId: string }) {
  const [state, action, pending] = useActionState<ResendState, FormData>(resendLogin, null);
  if (state?.ok) return <p className="text-sm text-linen/80">Sent! Check your inbox (and the spam folder).</p>;
  return (
    <form action={action} className="text-sm text-linen/70">
      <input type="hidden" name="session_id" value={sessionId} />
      Didn’t get it?{" "}
      <button disabled={pending} className="font-semibold text-marigold underline underline-offset-4 disabled:opacity-60">{pending ? "Sending…" : "Send it again"}</button>
      {state?.error && <span className="mt-2 block text-rose-200">{state.error}</span>}
    </form>
  );
}
