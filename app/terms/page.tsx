import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service · Celebrate", description: "The terms for using Celebrate." };

const mail = <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>;

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These terms are the agreement between you and {LEGAL.operator} (“we”, “us”) for using our service. By creating an account, managing an event or using an event page,
          you accept them. If you use {LEGAL.product} on behalf of someone else, such as a family member or a client, you confirm you can accept them for that person.
        </p>
      }
      sections={[
        {
          id: "service",
          title: "The service",
          body: (
            <p>
              {LEGAL.product} gives hosts a dashboard to run a celebration: an event website, guest list and RSVPs, invitations and reminders by email, WhatsApp and text message (SMS),
              seating, a timeline, tasks, check-in and a guest photo album. We may improve or change features over time. If we remove something important you are
              relying on for an upcoming event, we will tell you in advance.
            </p>
          ),
        },
        {
          id: "accounts",
          title: "Accounts",
          body: (
            <ul>
              <li>Host accounts are created by us or by an event owner who invites you. You must be at least 18.</li>
              <li>Keep your login details private. You are responsible for what happens under your account and for the co-hosts you give access to.</li>
              <li>Tell us right away at {mail} if you think someone else has accessed your account.</li>
            </ul>
          ),
        },
        {
          id: "guests",
          title: "Your guests and your messages",
          body: (
            <>
              <p>When you add guests and send invitations, you are responsible for that information and those messages. In particular, you agree to:</p>
              <ul>
                <li>only add people you actually know and are inviting, and only contact details you have a right to use;</li>
                <li>only send messages about your event: no advertising, promotions or unrelated content;</li>
                <li>respect a guest who asks not to be contacted again;</li>
                <li>follow the rules of the messaging channels you use, including WhatsApp’s Business and Commerce policies and, for text messages, US carrier rules: only text guests who gave you their mobile number for the event, and start each text with your names so guests know who it&rsquo;s from;</li>
                <li>tell your guests, where the law requires it, how their information is used. Our <Link href="/privacy">Privacy Policy</Link> describes it and you can point them there.</li>
              </ul>
              <p>We may pause sending for an event if messages are being reported as spam or are putting our sending reputation at risk.</p>
            </>
          ),
        },
        {
          id: "content",
          title: "Your content",
          body: (
            <>
              <p>
                You keep ownership of everything you and your guests add: text, photos, guest lists and replies. You give us permission to store, copy, display and
                send it only as needed to run {LEGAL.product} for you, and you can delete it at any time.
              </p>
              <p>
                Guests who upload photos confirm they took them or have the right to share them, and allow the hosts to view, download and keep them. Hosts can hide or
                delete any photo.
              </p>
            </>
          ),
        },
        {
          id: "use",
          title: "Acceptable use",
          body: (
            <>
              <p>You agree not to use {LEGAL.product} to:</p>
              <ul>
                <li>break the law or infringe anyone’s rights, including privacy and copyright;</li>
                <li>upload content that is illegal, hateful, sexually explicit, or that shows someone without their consent where consent is required;</li>
                <li>send spam or messages to people who haven’t been invited;</li>
                <li>try to access other people’s events or accounts, probe or overload the service, or get around its limits or security.</li>
              </ul>
              <p>We may remove content or suspend access that breaks these rules. Where reasonable, we will tell you first and give you a chance to fix it.</p>
            </>
          ),
        },
        {
          id: "fees",
          title: "Plans and payment",
          body: (
            <p>
              Each event comes with limits on guests and messages that we agree with you when it is set up. Prices and anything you need to pay are agreed before
              your event is activated. Unless we agree otherwise in writing, amounts already paid for an event that has been activated are not refundable.
            </p>
          ),
        },
        {
          id: "availability",
          title: "Availability",
          body: (
            <p>
              We work hard to keep {LEGAL.product} available, especially around event days, but we can’t promise it will never be interrupted. Messages depend on email
              providers and WhatsApp, which we don’t control: we can’t guarantee that every message is delivered or read. We recommend exporting a copy of your guest
              list before the big day; you can do it at any time from the Guests page.
            </p>
          ),
        },
        {
          id: "ending",
          title: "Ending",
          body: (
            <p>
              You can stop using {LEGAL.product} at any time and ask us to delete your events. We may end or suspend access if you seriously or repeatedly break these
              terms, or if we must by law. If we stop offering {LEGAL.product} altogether, we will give at least 30 days’ notice so you can export your information.
            </p>
          ),
        },
        {
          id: "liability",
          title: "Disclaimers and liability",
          body: (
            <>
              <p>
                {LEGAL.product} is provided “as is”. To the extent the law allows, we disclaim implied warranties such as fitness for a particular purpose. We are not
                responsible for the event itself, for venues, vendors or guests, or for decisions made using the information in the dashboard.
              </p>
              <p>
                To the extent the law allows, we are not liable for indirect or consequential losses, and our total liability for any claim relating to {LEGAL.product}{" "}
                is limited to the amount you paid us for the event in question in the 12 months before the claim. Nothing in these terms limits liability that cannot be
                limited by law, or your rights as a consumer.
              </p>
            </>
          ),
        },
        {
          id: "changes",
          title: "Changes to these terms",
          body: (
            <p>
              We may update these terms. We will change the date at the top and, for significant changes, tell hosts by email or in the dashboard before they apply.
              If you keep using {LEGAL.product} after that, the new terms apply.
            </p>
          ),
        },
        {
          id: "contact",
          title: "Contact",
          body: <p>Questions about these terms? Write to {mail}.</p>,
        },
      ]}
    />
  );
}
