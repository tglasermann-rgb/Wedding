// Row types mirroring supabase/migrations. Keep in sync with the schema.
export type EventType = "wedding" | "bar_mitzvah" | "bat_mitzvah" | "brit_milah" | "quinceanera" | "generic";
export type EventStatus = "draft" | "active" | "archived";
export type MemberRole = "owner" | "editor" | "viewer";
export type RsvpStatus = "pending" | "yes" | "no" | "maybe";
export type RsvpChannel = "web" | "whatsapp" | "email" | "admin" | "sms";
export type MessageChannel = "email" | "whatsapp" | "sms";
export type MessageStatus =
  | "queued" | "sending" | "sent" | "delivered" | "opened" | "read"
  | "clicked" | "replied" | "failed" | "bounced" | "skipped";
export type TableShape = "round" | "square" | "rect";

export interface EventRow {
  id: string;
  slug: string;
  type: EventType;
  title: string;
  hosts: string | null;
  event_date: string | null;
  timezone: string;
  locale: string;
  status: EventStatus;
  rsvp_deadline: string | null;
  limits: { max_guests: number; max_messages: number };
  meal_options: string[];
  final_count_due: string | null;
  final_count: number | null;
  final_count_at: string | null;
  photo_token: string;
  photos_enabled: boolean;
  /** Guests get a QR entry pass on their RSVP page (check-in by scan). Missing before its migration: treat as on. */
  checkin_qr?: boolean;
  /** Sender transactional campaign for this event's emails, so "From" shows the couple's name. Missing before its migration. */
  sender_campaign_id?: string | null;
  /** View-only RSVP link (/v/<token>) for family; null = off. Missing before its migration. */
  viewer_token?: string | null;
  created_at: string;
}

export interface SessionRow {
  id: string;
  event_id: string;
  name: string;
  starts_at: string | null;
  venue_name: string | null;
  address: string | null;
  map_url: string | null;
  /** What guests should wear, e.g. "Black tie". Shown on the website. */
  dress_code: string | null;
  sort: number;
  /** Everyone is invited; when false, only the guests in session_invites. */
  invite_all: boolean;
}

export interface HouseholdRow {
  id: string;
  event_id: string;
  name: string;
  token: string;
  max_plus_ones: number;
  side: string | null;
  tags: string[];
  notes: string | null;
}

export interface GuestRow {
  id: string;
  event_id: string;
  household_id: string;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  locale: string | null;
  is_child: boolean;
  is_plus_one: boolean;
  dietary: string | null;
  notes: string | null;
  email_opt_out: boolean;
  whatsapp_opt_out: boolean;
  /** Replied STOP to a text, or unsubscribed from one. Missing until the SMS migration is applied. */
  sms_opt_out?: boolean;
  /** When the guest ticked "text me" on their RSVP page (web-form SMS consent). */
  sms_consent_at?: string | null;
  meal: string | null;
  tags: string[];
  needs: string[];
  checked_in_at: string | null;
}

export interface RsvpRow {
  guest_id: string;
  session_id: string;
  event_id: string;
  status: RsvpStatus;
  channel: RsvpChannel | null;
  responded_at: string | null;
}

export interface TemplateRow {
  id: string;
  event_id: string;
  channel: MessageChannel;
  name: string;
  subject: string | null;
  body: string;
  wa_template_name: string | null;
  wa_language: string | null;
  layout?: "letter" | "envelope";
}

export interface MessageRow {
  id: string;
  event_id: string;
  guest_id: string;
  campaign_id: string | null;
  automation_id: string | null;
  channel: MessageChannel;
  to_address: string;
  subject: string | null;
  body: string | null;
  template_id: string | null;
  status: MessageStatus;
  provider_message_id: string | null;
  error: string | null;
  attempts: number;
  queued_at: string;
  sent_at: string | null;
  delivered_at: string | null;
  opened_at: string | null;
  clicked_at: string | null;
  replied_at: string | null;
}

export interface SeatingTableRow {
  id: string;
  layout_id: string;
  event_id: string;
  label: string;
  shape: TableShape;
  capacity: number;
  x: number;
  y: number;
  rotation: number;
  preset: string | null;
  size_in: number | null;
  one_sided: boolean;
}

export interface LayoutRow {
  id: string;
  event_id: string;
  name: string;
  width: number;
  height: number;
  share_token: string;
  share_enabled: boolean;
  share_seating: boolean;
  /** The event of the celebration this plan is for; null is the main plan. */
  session_id: string | null;
}

export interface LayoutItemRow {
  id: string;
  layout_id: string;
  event_id: string;
  kind: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
}

export interface TimelineItemRow {
  id: string;
  event_id: string;
  day: string | null;
  start_time: string;
  end_time: string | null;
  title: string;
  notes: string | null;
  location: string | null;
  people: string | null;
}

export interface TaskRow {
  id: string;
  event_id: string;
  title: string;
  notes: string | null;
  category: string | null;
  assignee: string | null;
  due_date: string | null;
  done_at: string | null;
  created_at: string;
}

export interface SeatAssignmentRow {
  layout_id: string;
  guest_id: string;
  table_id: string;
  event_id: string;
  seat_index: number | null;
}

export interface SeatingConstraintRow {
  id: string;
  event_id: string;
  kind: "together" | "apart";
  guest_a: string;
  guest_b: string;
}

/** A guest joined with household + rsvp info, used across dashboard/messaging. */
export interface GuestWithContext extends GuestRow {
  household: Pick<HouseholdRow, "id" | "name" | "token" | "side" | "tags">;
  rsvps: Pick<RsvpRow, "session_id" | "status">[];
  /** Ids of the sessions this guest is invited to (open sessions included). Missing means every session. */
  invited?: string[];
}

export interface PhotoRow {
  id: string;
  event_id: string;
  path: string;
  uploader_name: string | null;
  caption: string | null;
  width: number | null;
  height: number | null;
  hidden: boolean;
  created_at: string;
}
