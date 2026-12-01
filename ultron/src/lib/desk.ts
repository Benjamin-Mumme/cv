import { composeBriefing } from "./briefing";
import { deskNow } from "./clock";
import { loadFeeds, type Feeds } from "./feeds";
import { hashSeed } from "./voice";
import { heardOn, listHoldings, listMessages, listNotes, listReminders, openDraft } from "./store";
import type { DeskState } from "./types";
import { givenName, ownerKey, type Person } from "./viewer";

export async function loadDesk(person: Person, feeds?: Feeds): Promise<DeskState> {
  const owner = ownerKey(person);
  const name = givenName(person);
  const clock = deskNow();
  const [bundle, holdings, reminders, notes, messages, pending, heard] = await Promise.all([
    feeds ? Promise.resolve(feeds) : loadFeeds(owner),
    listHoldings(owner),
    listReminders(owner),
    listNotes(owner),
    listMessages(owner),
    openDraft(owner),
    heardOn(owner),
  ]);
  const briefing = composeBriefing(
    {
      name,
      inbox: bundle.inbox,
      events: bundle.events,
      files: bundle.files,
      holdings,
      reminders,
      sampleMail: bundle.mailMode === "sample",
      sampleCalendar: bundle.calendarMode === "sample",
      sampleFiles: bundle.filesMode === "sample",
    },
    hashSeed(`${clock.day}:${name}`),
  );
  return {
    viewerName: name,
    simulated: person.simulated,
    clock: clock.label,
    googleConfigured: bundle.googleConfigured,
    googleConnected: bundle.googleConnected,
    calendlyConfigured: bundle.calendlyConfigured,
    mailMode: bundle.mailMode,
    calendarMode: bundle.calendarMode,
    filesMode: bundle.filesMode,
    inbox: bundle.inbox,
    events: bundle.events,
    files: bundle.files,
    holdings,
    reminders,
    notes,
    messages,
    pending,
    briefing,
    speakBriefing: heard !== clock.day,
  };
}
