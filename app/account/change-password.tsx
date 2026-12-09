"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input } from "@/components/ui";

const MIN = 8;

export function ChangePasswordForm() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(true);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < MIN) return setState({ ok: false, msg: `Use at least ${MIN} characters.` });
    if (pw !== confirm) return setState({ ok: false, msg: "The two passwords don’t match." });
    setBusy(true);
    const { error } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setState({ ok: false, msg: error.message });
    setConfirm("");
    setState({ ok: true, msg: `Password changed to “${pw}”. Use it next time you log in.` });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <p className="text-sm text-stone-500">Type the password you want. If your browser offers a suggested password, you can ignore it.</p>
      <Field label="New password"><Input id="new-password" name="new-password" type={show ? "text" : "password"} autoComplete="off" required value={pw} onChange={(e) => { setPw(e.target.value); setState(null); }} /></Field>
      <Field label="Repeat new password"><Input id="confirm-password" name="confirm-password" type={show ? "text" : "password"} autoComplete="off" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      <label className="flex items-center gap-2 text-sm text-stone-600"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-[#2e1f3a]" /> Show what I&rsquo;m typing</label>
      <Button disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
      {state && <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`} role="status">{state.msg}</p>}
    </form>
  );
}
