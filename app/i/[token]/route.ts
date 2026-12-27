import { shortLinkRedirect } from "@/lib/short-link";

/** Short invitation link used in text messages: /i/<token> → /<slug>/invite?i=<token>. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return shortLinkRedirect(req, (await params).token, "invite");
}
