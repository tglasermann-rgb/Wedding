import { shortLinkRedirect } from "@/lib/short-link";

/** Short RSVP link used in text messages: /r/<token> → /<slug>?i=<token>. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  return shortLinkRedirect(req, (await params).token, "rsvp");
}
