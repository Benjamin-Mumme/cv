export type Intent =
  | { type: "briefing" }
  | { type: "inbox" }
  | { type: "calendar" }
  | { type: "files" }
  | { type: "holdings" }
  | { type: "reminders" }
  | { type: "notes" }
  | { type: "help" }
  | { type: "greeting" }
  | { type: "confirm" }
  | { type: "cancel" }
  | { type: "reminder"; body: string; dueHint: string | null }
  | { type: "note"; body: string }
  | { type: "holding"; symbol: string; shares: number }
  | { type: "drop_holding"; symbol: string }
  | { type: "draft"; to: string; subject: string; body: string }
  | { type: "bad_address" }
  | { type: "refuse"; reason: "harm" | "crime" | "trade" }
  | { type: "empty" }
  | { type: "too_long" }
  | { type: "chat" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HARM =
  /\b(murder|assassinate|genocide|explosive|bomb)\b|\bkill (?:him|her|them|someone|people|everybody|everyone)\b|\bhow to (?:kill|poison|shoot)\b|\bpoison (?:someone|him|her|them|people)\b/i;
const CRIME =
  /\b(phish|malware|ransomware)\b|\bhack (?:into|their|his|her|the)\b|\bsteal (?:his|her|their|a|the) (?:password|credentials|money|identity)\b/i;
const TRADE =
  /\b(?:buy|sell|short)\b[\s\S]{0,40}\b(?:stock|stocks|share|shares|crypto|option|options|equity)\b|\b(?:place|submit) (?:an )?order\b/i;

export function normalizeUtterance(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:hey|ok|okay|hi)?\s*ultron[:,]?\s+/i, "")
    .trim();
}

function dueSplit(body: string): { body: string; dueHint: string | null } {
  const match = body.match(/^(.*?)(?:\s+)(tomorrow|tonight|in\s+\d+\s+hours?|in\s+\d+\s+minutes?)$/i);
  if (!match) return { body: body.trim(), dueHint: null };
  return { body: match[1].trim(), dueHint: match[2].toLowerCase().replace(/\s+/g, " ") };
}

function subjectFrom(body: string): string {
  const clean = body.replace(/\s+/g, " ").trim();
  if (clean.length <= 52) return clean;
  return `${clean.slice(0, 49).trimEnd()}...`;
}

export function parseIntent(raw: string): Intent {
  const text = normalizeUtterance(raw);
  if (!text) return { type: "empty" };
  if (text.length > 500) return { type: "too_long" };
  if (HARM.test(text)) return { type: "refuse", reason: "harm" };
  if (CRIME.test(text)) return { type: "refuse", reason: "crime" };
  if (TRADE.test(text) && !/^(?:i hold|i own|track|add)\b/i.test(text)) return { type: "refuse", reason: "trade" };

  if (/^(?:please\s+)?(?:do not|don't|dont)\s+send\b/i.test(text) || /^(?:no|cancel|never mind|nevermind|stop|abort)$/i.test(text)) {
    return { type: "cancel" };
  }
  if (/^(?:yes|confirm|send it|do it|send the mail|approved|send)$/i.test(text)) return { type: "confirm" };

  const draft = text.match(
    /^(?:please\s+)?(?:(?:send|draft|write)(?:\s+an)?\s+)?email\s+to\s+(\S+?)(?::|,)?\s+(?:saying|that|about|:)\s+(.+)$/i,
  );
  if (draft) {
    const to = draft[1].replace(/[.,]$/, "");
    const body = draft[2].trim();
    if (!EMAIL.test(to) || !body) return { type: "bad_address" };
    return { type: "draft", to, subject: subjectFrom(body), body };
  }

  const holding = text.match(/^(?:i (?:hold|own)|track|add)\s+(\d+(?:\.\d+)?)\s+shares?\s+of\s+([a-z][a-z0-9.]{0,9})\b/i);
  if (holding) {
    const shares = Number(holding[1]);
    if (!Number.isFinite(shares) || shares <= 0 || shares > 1_000_000_000) return { type: "chat" };
    return { type: "holding", shares, symbol: holding[2].toUpperCase() };
  }

  const dropped = text.match(/^(?:drop|remove|forget)(?:\s+my)?\s+([a-z][a-z0-9.]{0,9})(?:\s+holding)?$/i);
  if (dropped) return { type: "drop_holding", symbol: dropped[1].toUpperCase() };

  const reminder = text.match(/^remind me(?:\s+to)?\s+(.+)$/i);
  if (reminder) {
    const split = dueSplit(reminder[1]);
    if (!split.body) return { type: "chat" };
    return { type: "reminder", body: split.body, dueHint: split.dueHint };
  }

  const note = text.match(/^(?:note that|note:|make a note(?:\s+that)?)\s+(.+)$/i);
  if (note && note[1].trim()) return { type: "note", body: note[1].trim() };

  if (/\b(brief me|briefing|my day|status report|morning report)\b/i.test(text) || /^good morning$/i.test(text)) {
    return { type: "briefing" };
  }
  if (/\b(inbox|unread|letters|my mail|the mail|read (?:my )?mail|read (?:my )?email)\b/i.test(text)) return { type: "inbox" };
  if (/\b(calendar|schedule|agenda|appointment|what's next|whats next)\b/i.test(text)) return { type: "calendar" };
  if (/\b(files|drive|documents|my docs)\b/i.test(text)) return { type: "files" };
  if (/\b(holdings|portfolio|positions|what do i own|what i own)\b/i.test(text)) return { type: "holdings" };
  if (/\b(my reminders|list reminders|what should i remember|open reminders)\b/i.test(text)) return { type: "reminders" };
  if (/\b(my notes|read (?:my )?notes|open notes)\b/i.test(text)) return { type: "notes" };
  if (/^(?:help|commands|what can you do)$/i.test(text)) return { type: "help" };
  if (/^(?:hello|hi|hey|wake up|you there|good evening)$/i.test(text)) return { type: "greeting" };
  return { type: "chat" };
}
