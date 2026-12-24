export type PresetStatus = "pending" | "maybe" | "yes" | "no";

/** The moments the composer offers, with their starting words. Invitations and save-the-dates go out as the envelope email. */
export const PRESETS: { id: string; label: string; emoji: string; audience: PresetStatus[]; subject: string; body: string; wa: string }[] = [
  {
    id: "save", label: "Save the date", emoji: "📅", audience: [], wa: "save_the_date",
    subject: "Save the date — {{event_title}}",
    body: "Dear {{household}}! 💛\n\nSave the date: {{event_title}} is happening on {{event_date}}. A formal invitation will follow — we really hope you can be there.\n\nOpen your envelope: {{invite_link}}",
  },
  {
    id: "invite", label: "Invitation", emoji: "💌", audience: [], wa: "event_invitation",
    subject: "{{hosts}} — You're invited!",
    body: "Dear {{household}}, you're invited to {{event_title}} on {{event_date}}. We'd love to celebrate with you! 💌\n\nOpen your invitation: {{invite_link}}",
  },
  {
    id: "reminder", label: "RSVP reminder", emoji: "⏰", audience: ["pending", "maybe"], wa: "rsvp_reminder",
    subject: "Will you join us? Please RSVP",
    body: "Dear {{household}}, just a friendly reminder to RSVP for {{event_title}} on {{event_date}}. It only takes a minute: {{rsvp_link}}",
  },
  {
    id: "details", label: "Final details", emoji: "📍", audience: ["yes"], wa: "event_details",
    subject: "Everything you need for {{event_date}}",
    body: "Dear {{household}}! We're so excited to see you at {{event_title}} on {{event_date}}. Your entry pass, the schedule and directions are all here: {{rsvp_link}}",
  },
  {
    id: "thanks", label: "Thank you", emoji: "🙏", audience: ["yes"], wa: "thank_you",
    subject: "Thank you for celebrating with us",
    body: "Dear {{household}}, thank you for being part of {{event_title}}. It meant the world to us. 💛\n\nWith love, {{hosts}}",
  },
];

/** Email layout a preset is sent with. */
export const presetLayout = (presetId: string): "envelope" | "letter" => (["invite", "save"].includes(presetId) ? "envelope" : "letter");
