/** Centralised env access. Functions (not constants) so builds work without secrets. */
function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}
export const env = {
  supabaseUrl: () => req("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: () => req("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  supabaseServiceKey: () => req("SUPABASE_SERVICE_ROLE_KEY"),
  appUrl: () => (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  cronSecret: () => process.env.CRON_SECRET ?? "",
  sender: () =>
    process.env.SENDER_API_KEY?.trim()
      ? {
          // Tolerate keys pasted with surrounding spaces, quotes or a "Bearer " prefix.
          apiKey: process.env.SENDER_API_KEY.trim().replace(/^["']|["']$/g, "").replace(/^Bearer\s+/i, ""),
          fromEmail: req("EMAIL_FROM").trim(),
          fromName: process.env.EMAIL_FROM_NAME?.trim() || "Invitations",
          // Sender transactional campaign with click tracking off (see lib/messaging/sender.ts).
          transactionalId: process.env.SENDER_TRANSACTIONAL_ID?.trim() || undefined,
        }
      : null,
  whatsapp: () =>
    process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
      ? { token: process.env.WHATSAPP_TOKEN, phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID }
      : null,
  /** Text messages via Twilio; null until the account SID, auth token and a sender (service or number) are set. */
  twilio: () => {
    const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID?.trim() || undefined;
    const from = process.env.TWILIO_FROM_NUMBER?.trim() || undefined;
    return accountSid && authToken && (messagingServiceSid || from) ? { accountSid, authToken, messagingServiceSid, from } : null;
  },
  whatsappAppSecret: () => process.env.WHATSAPP_APP_SECRET ?? "",
  whatsappVerifyToken: () => process.env.WHATSAPP_VERIFY_TOKEN ?? "",
  /** Stripe billing; null until STRIPE_SECRET_KEY is set (the pricing page then takes requests instead). */
  stripe: () =>
    process.env.STRIPE_SECRET_KEY?.trim()
      ? {
          secretKey: process.env.STRIPE_SECRET_KEY.trim(),
          webhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "",
          prices: {
            essential: process.env.STRIPE_PRICE_ESSENTIAL?.trim() || undefined,
            complete: process.env.STRIPE_PRICE_COMPLETE?.trim() || undefined,
            destination: process.env.STRIPE_PRICE_DESTINATION?.trim() || undefined,
          },
        }
      : null,
};
