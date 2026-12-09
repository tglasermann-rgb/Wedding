/** Starter templates created with every new event. */
export const DEFAULT_TEMPLATES = [
  {
    channel: "email" as const,
    name: "Invitation",
    subject: "{{hosts}} — You're invited!",
    body: "Dear {{household}},\n\nWe'd love for you to join us at {{event_title}} on {{event_date}}.\n\nEverything you need to know, and your RSVP, is on our page.",
  },
  {
    channel: "email" as const,
    name: "RSVP reminder",
    subject: "Will you join us? Please RSVP",
    body: "Dear {{household}},\n\nWe haven't received your RSVP for {{event_title}} yet. Could you let us know using the link below?",
  },
  {
    channel: "whatsapp" as const,
    name: "WhatsApp invitation",
    subject: null,
    body: "Dear {{household}}, you're invited to {{event_title}} on {{event_date}}. RSVP here: {{rsvp_link}}",
    wa_template_name: "event_invitation",
    wa_language: "en_US",
  },
];
