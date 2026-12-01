import type { EventItem, FileItem, MailItem } from "./types";

export const sampleInbox: MailItem[] = [
  {
    id: "sample-mail-1",
    from: "Ada Morse",
    subject: "The reactor is humming again",
    snippet: "Third night this week. I am choosing to call it a feature.",
  },
  {
    id: "sample-mail-2",
    from: "Quinn Hale",
    subject: "Lunch, if anyone still eats",
    snippet: "There is a table by the glass. I will be the one not panicking.",
  },
  {
    id: "sample-mail-3",
    from: "Northline Archives",
    subject: "Your badge expired in 1974",
    snippet: "Please return it, or at least stop wearing it to dinner.",
  },
];

export const sampleEvents: EventItem[] = [
  { id: "sample-event-1", title: "Design review, Lab 3", when: "Today, 9:10 AM PT", source: "sample" },
  { id: "sample-event-2", title: "Walk the perimeter", when: "Today, 1:00 PM PT", source: "sample" },
  { id: "sample-event-3", title: "Call with the quiet investors", when: "Today, 4:40 PM PT", source: "sample" },
];

export const sampleFiles: FileItem[] = [
  { id: "sample-file-1", name: "perimeter-notes.txt", when: "Yesterday", href: "" },
  { id: "sample-file-2", name: "optic-calibration.pdf", when: "Monday", href: "" },
  { id: "sample-file-3", name: "species-report.md", when: "Last week", href: "" },
];
