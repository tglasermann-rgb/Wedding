import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy · Celebrate", description: "How Celebrate collects, uses and protects personal information." };

const mail = <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          {LEGAL.product} helps people host celebrations: an event website, RSVPs, invitations by email, WhatsApp and text message (SMS), seating, check-in and a shared photo album.
          This policy explains what personal information we handle when you use it, why, and the choices you have. It applies to hosts who use the dashboard,
          to guests who receive an invitation or visit an event page, and to anyone who contacts us.
        </p>
      }
      sections={[
        {
          id: "who",
          title: "Who is responsible",
          body: (
            <>
              <p>{LEGAL.operator === LEGAL.product ? <>{LEGAL.product} (“we”, “us”) provides this service.</> : <>{LEGAL.operator} (“we”, “us”) runs {LEGAL.product}.</>} You can reach us at {mail}.</p>
              <p>
                <strong>Hosts decide who is invited.</strong> When a host adds guests and sends invitations, the host decides what information to collect and how to use it;
                we process guest information on the host’s behalf and following their instructions. For host accounts, our website and contact requests, we decide how
                information is used.
              </p>
              <p>If you are a guest and want to change or remove your details, you can ask the host directly or write to us and we will pass it on or help.</p>
            </>
          ),
        },
        {
          id: "collect",
          title: "What we collect",
          body: (
            <>
              <p><strong>Hosts and co-hosts:</strong> name, email address, password (stored only as a secure hash), the events you manage and the changes you make.</p>
              <p><strong>Guests</strong>, as entered by the host or by the guest when replying:</p>
              <ul>
                <li>name, household, email address and phone number;</li>
                <li>RSVP answers: whether you are coming, to which parts of the event, and any answers to the couple’s own questions;</li>
                <li>table and seat assignments, and the time you checked in at the event;</li>
                <li>delivery information for the invitations sent to you, such as whether an email was delivered, opened or a link clicked, whether a WhatsApp message was delivered or read, and whether a text message was delivered and any reply you sent to it.</li>
              </ul>
              <p>
                Answers to the couple’s questions can sometimes reveal health or religious information. Only share what you are comfortable with; it is used only to plan the event and is visible
                only to the hosts.
              </p>
              <p><strong>Photos:</strong> pictures guests upload to an event album and the name they choose to add.</p>
              <p><strong>Contact requests:</strong> what you enter in the “Create your page” form: name, email, phone, event details and your message.</p>
              <p><strong>Technical data:</strong> IP address, browser type and basic logs that our hosting providers record to keep the service secure and working.</p>
            </>
          ),
        },
        {
          id: "use",
          title: "How we use it",
          body: (
            <ul>
              <li>to provide the service: show event pages, record RSVPs, send the invitations and reminders the host schedules, build seating plans, run check-in and the photo album;</li>
              <li>to show hosts how their invitations are doing (delivered, opened, replied) and who is attending;</li>
              <li>to answer contact requests and support questions;</li>
              <li>to keep the service secure, prevent abuse and fix problems;</li>
              <li>to meet legal obligations.</li>
            </ul>
          ),
        },
        {
          id: "basis",
          title: "Legal bases",
          body: (
            <p>
              Where privacy laws such as the GDPR apply, we rely on: performing our agreement with hosts; the host’s legitimate interest in organising their event and
              contacting their guests; our legitimate interest in keeping the service secure; your consent where we ask for it; and legal obligations.
            </p>
          ),
        },
        {
          id: "share",
          title: "Who we share it with",
          body: (
            <>
              <p>We do not sell personal information and we do not use it for advertising. We share it only:</p>
              <ul>
                <li>with the hosts and co-hosts of the event it belongs to;</li>
                <li>with service providers that run parts of {LEGAL.product} for us under contract: Supabase (database, login and file storage), Vercel (website hosting), Sender (email delivery), Meta’s WhatsApp Business Platform (WhatsApp messages) and Twilio (text messages);</li>
                <li>when required by law, or to protect the rights and safety of our users or others.</li>
              </ul>
              <p>These providers may process information in the United States and other countries. Where required, transfers rely on appropriate safeguards such as standard contractual clauses.</p>
            </>
          ),
        },
        {
          id: "sms",
          title: "Text messages (SMS)",
          body: (
            <>
              <p>
                Hosts can send their guests invitations, reminders and updates about their event by text message from the {LEGAL.product} number.
                A host only adds a guest&rsquo;s mobile number when the guest gave it to them to be contacted about the event, and guests can also sign up themselves on their RSVP page by entering their number and ticking a box that is never pre-ticked.
                Texts are only about that event: never advertising or promotions. How many you get depends on the host, usually a few per event.
              </p>
              <ul>
                <li>Reply <strong>STOP</strong> to any text to stop getting them; you&rsquo;ll get one confirmation and nothing more. Reply <strong>HELP</strong> for help, or write to {mail}.</li>
                <li>Message and data rates may apply. Carriers are not liable for delayed or undelivered messages.</li>
                <li>
                  <strong>Mobile numbers and text-message consent are never shared with or sold to third parties or affiliates for marketing or promotional purposes.</strong>{" "}
                  They are only used to send the event&rsquo;s messages, through our text-message provider Twilio.
                </li>
              </ul>
            </>
          ),
        },
        {
          id: "public",
          title: "What is visible to others",
          body: (
            <ul>
              <li>An event website is visible to anyone who has its link. It shows what the host chooses to publish, never the guest list.</li>
              <li>Your RSVP link is personal: it lets you see and change your household’s reply, so don’t share it.</li>
              <li>Album photos are visible to the hosts, and anyone with a photo’s link can open it. Hosts can hide or delete any photo.</li>
            </ul>
          ),
        },
        {
          id: "cookies",
          title: "Cookies and tracking",
          body: (
            <>
              <p>
                We use only the cookies needed to keep hosts logged in. We don’t use advertising or analytics cookies, and we don’t track you across other websites.
              </p>
              <p>
                Invitation emails contain a small image and tracked links so the host can see whether the invitation was opened. You can block this by turning off
                automatic image loading in your email app.
              </p>
            </>
          ),
        },
        {
          id: "retention",
          title: "How long we keep it",
          body: (
            <p>
              We keep event information while the host’s account is active, so they can look back on their event. Hosts can delete guests, messages and photos at any
              time. When a host asks us to delete an event or account, we delete it within 30 days, apart from copies in routine backups that expire shortly after,
              and anything we must keep by law. Contact requests are kept for up to two years.
            </p>
          ),
        },
        {
          id: "security",
          title: "Security",
          body: (
            <p>
              Information is encrypted in transit, access is limited by role (host, editor, viewer) and checked on every request, and passwords are stored only as
              secure hashes. No system is perfectly secure, so please use a strong password and tell us right away at {mail} if you notice anything wrong.
            </p>
          ),
        },
        {
          id: "rights",
          title: "Your choices and rights",
          body: (
            <>
              <p>
                Depending on where you live, you may have the right to access, correct, delete or download your information, to object to or restrict how it is used,
                and to withdraw consent. To use these rights, write to {mail}. We will reply within 30 days. If you are a guest, we may involve the host who added you.
              </p>
              <p>To stop receiving invitations for an event, ask the host or write to us. You can also complain to your local data protection authority.</p>
              <p>California residents: we do not sell or share personal information for cross-context behavioural advertising.</p>
            </>
          ),
        },
        {
          id: "children",
          title: "Children",
          body: (
            <p>
              Host accounts are for adults. Children may appear on a guest list or in photos because a host or parent added them; that information is handled the
              same way as other guest information and can be removed on request.
            </p>
          ),
        },
        {
          id: "changes",
          title: "Changes to this policy",
          body: <p>If we change this policy we will update the date at the top, and for significant changes we will tell hosts by email or in the dashboard.</p>,
        },
      ]}
    />
  );
}
