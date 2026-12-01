export type FeedMode = "live" | "sample" | "error";

export type MailItem = {
  id: string;
  from: string;
  subject: string;
  snippet: string;
};

export type EventItem = {
  id: string;
  title: string;
  when: string;
  source: string;
};

export type FileItem = {
  id: string;
  name: string;
  when: string;
  href: string;
};

export type HoldingItem = {
  symbol: string;
  shares: number;
};

export type ReminderItem = {
  id: string;
  body: string;
  dueHint: string | null;
};

export type NoteItem = {
  id: string;
  body: string;
};

export type MessageItem = {
  role: "user" | "ultron";
  body: string;
};

export type PendingMail = {
  id: string;
  to: string;
  subject: string;
  body: string;
};

export type DeskState = {
  viewerName: string;
  simulated: boolean;
  clock: string;
  googleConfigured: boolean;
  googleConnected: boolean;
  calendlyConfigured: boolean;
  mailMode: FeedMode;
  calendarMode: FeedMode;
  filesMode: FeedMode;
  inbox: MailItem[];
  events: EventItem[];
  files: FileItem[];
  holdings: HoldingItem[];
  reminders: ReminderItem[];
  notes: NoteItem[];
  messages: MessageItem[];
  pending: PendingMail | null;
  briefing: string;
  speakBriefing: boolean;
};
