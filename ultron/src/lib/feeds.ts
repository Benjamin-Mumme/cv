import { listCalendlyEvents, calendlyConfigured } from "./calendly";
import { accessToken, googleConfigured, listEvents, listFiles, listInbox } from "./google";
import { sampleEvents, sampleFiles, sampleInbox } from "./sample";
import { hasRefreshToken, readRefreshToken } from "./store";
import type { EventItem, FeedMode, FileItem, MailItem } from "./types";

export type Feeds = {
  googleConfigured: boolean;
  googleConnected: boolean;
  calendlyConfigured: boolean;
  mailMode: FeedMode;
  calendarMode: FeedMode;
  filesMode: FeedMode;
  inbox: MailItem[];
  events: EventItem[];
  files: FileItem[];
};

export async function loadFeeds(owner: string): Promise<Feeds> {
  const configured = googleConfigured();
  const calendly = calendlyConfigured();
  const connected = configured && (await hasRefreshToken(owner));
  const base: Feeds = {
    googleConfigured: configured,
    googleConnected: connected,
    calendlyConfigured: calendly,
    mailMode: "sample",
    calendarMode: "sample",
    filesMode: "sample",
    inbox: sampleInbox,
    events: sampleEvents,
    files: sampleFiles,
  };
  if (!connected && !calendly) return base;

  let token: string | null = null;
  if (connected) {
    const refresh = await readRefreshToken(owner);
    token = refresh ? await accessToken(refresh) : null;
    if (!token) {
      base.mailMode = "error";
      base.calendarMode = "error";
      base.filesMode = "error";
      base.inbox = [];
      base.events = [];
      base.files = [];
    }
  }

  if (token) {
    const [mail, events, files] = await Promise.all([
      settle(() => listInbox(token)),
      settle(() => listEvents(token)),
      settle(() => listFiles(token)),
    ]);
    base.mailMode = mail.ok ? "live" : "error";
    base.inbox = mail.ok ? mail.value : [];
    base.filesMode = files.ok ? "live" : "error";
    base.files = files.ok ? files.value : [];
    if (events.ok) {
      base.events = events.value.map(({ start: _start, ...event }) => event);
      base.calendarMode = "live";
    } else {
      base.events = [];
      base.calendarMode = "error";
    }
  } else if (!connected) {
    base.events = [];
    base.calendarMode = calendly ? "live" : "sample";
    if (!calendly) base.events = sampleEvents;
  }

  if (calendly) {
    const booked = await settle(() => listCalendlyEvents());
    if (booked.ok) {
      const extras = booked.value.map(({ start: _start, ...event }) => event);
      if (base.calendarMode === "live") base.events = [...base.events, ...extras].slice(0, 8);
      else {
        base.events = extras;
        base.calendarMode = "live";
      }
    } else if (base.calendarMode !== "live") {
      base.events = [];
      base.calendarMode = "error";
    }
  }

  if (!connected && !calendly) {
    return {
      ...base,
      mailMode: "sample",
      calendarMode: "sample",
      filesMode: "sample",
      inbox: sampleInbox,
      events: sampleEvents,
      files: sampleFiles,
    };
  }
  if (!connected) {
    base.mailMode = "sample";
    base.inbox = sampleInbox;
    base.filesMode = "sample";
    base.files = sampleFiles;
  }
  return base;
}

async function settle<T>(run: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await run() };
  } catch {
    return { ok: false };
  }
}
