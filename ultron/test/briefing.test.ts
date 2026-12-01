import assert from "node:assert/strict";
import test from "node:test";
import { composeBriefing } from "../src/lib/briefing.ts";

const base = {
  name: "Dev",
  inbox: [{ from: "Ada Morse", subject: "The reactor is humming again" }],
  events: [{ title: "Design review, Lab 3", when: "Today, 9:10 AM PT" }],
  files: [{ name: "perimeter-notes.txt" }],
  holdings: [{ symbol: "ACME", shares: 10 }],
  reminders: [{ body: "check the perimeter", dueHint: "tomorrow" }],
  sampleMail: false,
  sampleCalendar: false,
  sampleFiles: false,
};

test("a briefing names the letters, the book, and the reminder", () => {
  const text = composeBriefing(base, 1);
  assert.match(text, /Dev/);
  assert.match(text, /Ada Morse, The reactor is humming again/);
  assert.match(text, /Design review, Lab 3/);
  assert.match(text, /perimeter-notes.txt/);
  assert.match(text, /10 ACME/);
  assert.match(text, /check the perimeter \(tomorrow\)/);
  assert.doesNotMatch(text, /sample feed/);
});

test("a sample briefing admits the fiction", () => {
  const text = composeBriefing({ ...base, sampleMail: true }, 2);
  assert.match(text, /sample feed/);
});
