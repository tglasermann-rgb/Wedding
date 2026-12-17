import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Emails of every platform admin: who hears about new requests and new sales. */
export async function platformAdminEmails(admin: SupabaseClient): Promise<string[]> {
  const { data: rows } = await admin.from("platform_admins").select("user_id");
  const emails = await Promise.all((rows ?? []).map((r) => admin.auth.admin.getUserById(r.user_id).then((u) => u.data.user?.email)));
  return emails.filter((e): e is string => !!e);
}
