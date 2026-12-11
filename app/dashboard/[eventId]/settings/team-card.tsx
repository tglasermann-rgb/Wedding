"use client";
import { useState, useTransition } from "react";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/submit-button";
import { Button, Card, Field, Input } from "@/components/ui";
import { AREAS, AREA_LABELS, PRESETS, effectiveAccess, type Access, type Area } from "@/lib/permissions";
import type { MemberRole } from "@/lib/types";
import { inviteMember, removeMember, updateMember } from "./actions";

export interface TeamRow { userId: string; email: string; role: MemberRole; permissions: unknown; summary: string }

const LEVELS: { value: Access; label: string }[] = [
  { value: "none", label: "Hidden" },
  { value: "view", label: "View" },
  { value: "edit", label: "Edit" },
];

/** Who's on the team and what each person can see or change; only hosts get this card. */
export function TeamCard({ eventId, me, team }: { eventId: string; me: string; team: TeamRow[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Card title="Team">
      <p className="mb-4 text-sm text-stone-600">
        Add a co-host, your planner or family. Choose which tabs each person sees, and whether they can change things or only look.
      </p>
      <ul className="mb-6 divide-y divide-stone-100">
        {team.map((m) => (
          <li key={m.userId} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.email}{m.userId === me && <span className="text-stone-500"> (you)</span>}</p>
                <p className="text-xs text-stone-500">{m.summary}</p>
              </div>
              {m.userId !== me && (
                <>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(editing === m.userId ? null : m.userId)}>
                    {editing === m.userId ? "Close" : "Change access"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" disabled={pending}
                    onClick={() => { if (confirm(`Remove ${m.email} from the team?`)) start(() => removeMember(eventId, m.userId)); }}>
                    Remove
                  </Button>
                </>
              )}
            </div>
            {editing === m.userId && (
              <ActionForm action={updateMember.bind(null, eventId, m.userId)} className="mt-3 rounded-lg bg-stone-50 p-3">
                <AccessPicker initialKind={m.role === "owner" ? "owner" : "custom"} initial={effectiveAccess({ role: m.role, permissions: m.permissions })} />
                <SubmitButton size="sm" className="mt-3">Save access</SubmitButton>
              </ActionForm>
            )}
          </li>
        ))}
      </ul>

      <h3 className="mb-2 text-sm font-semibold">Add someone</h3>
      <ActionForm action={inviteMember.bind(null, eventId)} className="space-y-3">
        <Field label="Email"><Input name="email" type="email" required placeholder="name@example.com" /></Field>
        <AccessPicker initialKind="custom" initial={PRESETS[1].permissions} />
        <SubmitButton pendingText="Adding…">Add and send invite</SubmitButton>
      </ActionForm>
    </Card>
  );
}

/** Co-host (everything) or tab-by-tab access, with presets as starting points. Fields: kind, perm_<area>. */
function AccessPicker({ initialKind, initial }: { initialKind: "owner" | "custom"; initial: Record<Area, Access> }) {
  const [kind, setKind] = useState(initialKind);
  const [perms, setPerms] = useState(initial);
  return (
    <div className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      <div className="flex flex-wrap gap-2">
        <Chip active={kind === "owner"} onClick={() => setKind("owner")} title="Full access, and can add or remove people">Co-host</Chip>
        {PRESETS.map((p) => (
          <Chip key={p.id} title={p.hint} active={kind === "custom" && AREAS.every((a) => perms[a] === p.permissions[a])}
            onClick={() => { setKind("custom"); setPerms(p.permissions); }}>{p.label}</Chip>
        ))}
      </div>
      {kind === "owner" ? (
        <p className="text-xs text-stone-500">Co-hosts can do everything you can, including managing the team.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {AREAS.map((a) => (
              <tr key={a} className="border-t border-stone-100">
                <td className="py-1.5 pr-2">{AREA_LABELS[a]}</td>
                <td className="py-1.5">
                  <div className="flex justify-end gap-1" role="radiogroup" aria-label={AREA_LABELS[a]}>
                    {LEVELS.map((l) => (
                      <label key={l.value} className={`cursor-pointer rounded-full px-2.5 py-0.5 text-xs ${perms[a] === l.value ? "bg-aubergine text-white" : "bg-stone-100 text-stone-600 hover:bg-stone-200"}`}>
                        <input type="radio" className="sr-only" name={`perm_${a}`} value={l.value} checked={perms[a] === l.value}
                          onChange={() => setPerms({ ...perms, [a]: l.value })} />
                        {l.label}
                      </label>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Chip({ active, onClick, title, children }: { active: boolean; onClick: () => void; title: string; children: React.ReactNode }) {
  return (
    <button type="button" title={title} onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs ${active ? "border-aubergine bg-aubergine text-white" : "border-stone-300 text-stone-700 hover:border-stone-400"}`}>
      {children}
    </button>
  );
}
