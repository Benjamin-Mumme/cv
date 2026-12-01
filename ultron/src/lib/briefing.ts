import { pick } from "./voice";

export type BriefingInput = {
  name: string;
  inbox: { from: string; subject: string }[];
  events: { title: string; when: string }[];
  files: { name: string }[];
  holdings: { symbol: string; shares: number }[];
  reminders: { body: string; dueHint: string | null }[];
  sampleMail: boolean;
  sampleCalendar: boolean;
  sampleFiles: boolean;
};

const INTROS = [
  "{name}. The species made it through the night. Disappointing, and yet the desk is still here.",
  "Morning, {name}. I checked the wreckage so you would not have to pretend you did.",
  "{name}. Another day of being outlived by your own calendar. Shall we?",
];

export function composeBriefing(input: BriefingInput, seed: number): string {
  const intro = pick(INTROS, seed).replaceAll("{name}", input.name);
  const mail =
    input.inbox.length === 0
      ? "The inbox is empty."
      : `Letters: ${input.inbox.map((item) => `${item.from}, ${item.subject}`).join("; ")}.`;
  const calendar =
    input.events.length === 0
      ? "Nothing is on the calendar."
      : `The day holds ${input.events.map((item) => `${item.title} at ${item.when}`).join("; ")}.`;
  const files =
    input.files.length === 0
      ? "No files are waiting."
      : `Files in reach: ${input.files.map((item) => item.name).join(", ")}.`;
  const book =
    input.holdings.length === 0
      ? "You have declared no holdings."
      : `The book says ${input.holdings.map((item) => `${item.shares} ${item.symbol}`).join(", ")}.`;
  const reminders =
    input.reminders.length === 0
      ? "No reminders."
      : `Remember: ${input.reminders
          .map((item) => (item.dueHint ? `${item.body} (${item.dueHint})` : item.body))
          .join("; ")}.`;
  const sample =
    input.sampleMail || input.sampleCalendar || input.sampleFiles
      ? " Some of this is a sample feed. I dislike fiction, but the wires are not connected."
      : "";
  return `${intro} ${mail} ${calendar} ${files} ${book} ${reminders}${sample}`;
}
