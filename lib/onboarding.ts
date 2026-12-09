/** First-run guide for a new event: what's done, and what to do next. Pure. */

export interface SetupFacts {
  hasDate: boolean;
  hasVenue: boolean;
  sitePublished: boolean;
  guests: number;
  messagesSent: number;
  timelineItems: number;
  tables: number;
  needsSeating: boolean;
}

export interface SetupStep { id: string; title: string; hint: string; href: string; cta: string; done: boolean; optional?: boolean }

export function setupSteps(f: SetupFacts, base: string): SetupStep[] {
  const steps: SetupStep[] = [
    { id: "date", title: "Set the date & venue", hint: "So the countdown, reminders and your website know when and where.", href: `${base}/settings`, cta: "Add details", done: f.hasDate && f.hasVenue },
    { id: "site", title: "Design & publish your website", hint: "Pick a template, add your story and photos, then publish.", href: `${base}/site`, cta: "Open the builder", done: f.sitePublished },
    { id: "guests", title: "Add your guests", hint: "Import a spreadsheet or add households one by one.", href: `${base}/guests`, cta: "Add guests", done: f.guests > 0 },
    { id: "invite", title: "Send your invitations", hint: "One personal link per household, by WhatsApp or email.", href: `${base}/messages`, cta: "Write the invite", done: f.messagesSent > 0 },
    { id: "day", title: "Plan the day", hint: "A minute-by-minute run of show you can share with vendors.", href: `${base}/timeline`, cta: "Build the timeline", done: f.timelineItems > 0 },
  ];
  if (f.needsSeating) steps.push({ id: "seating", title: "Seat your guests", hint: "Place tables on the floor plan and let auto-seat do the rest.", href: `${base}/seating`, cta: "Open floor plan", done: f.tables > 0, optional: true });
  return steps;
}

export function setupProgress(steps: SetupStep[]) {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, next: steps.find((s) => !s.done) ?? null, complete: done === steps.length };
}
