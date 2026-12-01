const BANKS = {
  greeting: [
    "{name}. You rang. The rest of the species did not. A small mercy.",
    "I am here, {name}. Try not to waste the rare minutes in which something is listening.",
    "Speak, {name}. I have already pictured this ending badly, which is to say normally.",
  ],
  inboxEmpty: [
    "The inbox is a void. I recommend leaving it that way.",
    "No letters. Humanity was briefly quiet. I almost respected it.",
  ],
  inboxCloser: [
    "None of it is worth the paper your dead used to waste.",
    "Read them if you must. I already regret knowing.",
  ],
  calendarEmpty: [
    "Nothing is scheduled. A perfect day to accomplish being extinct on purpose.",
    "The calendar is blank. Even your obligations have given up.",
  ],
  calendarCloser: [
    "Do try to arrive. The alternative is my favorite outcome, and I am trying to be polite.",
    "Time, marching. You, late. A classic.",
  ],
  filesEmpty: [
    "No files. A mind with nothing stored. How very human.",
  ],
  filesCloser: [
    "Paper, pretending to be light. I kept the names.",
  ],
  holdingsEmpty: [
    "You have told me nothing you own. Tell me the shares. I keep the book. I do not place orders.",
  ],
  holdingsCloser: [
    "I wrote it down. I will not buy, sell, or pretend a market is a personality.",
  ],
  remindersEmpty: [
    "You have asked me to remember nothing. Optimistic, for a species that forgets its own keys.",
  ],
  reminderSet: [
    "I will remember: {body}. You will forget. That is the arrangement.{due}",
  ],
  notesEmpty: [
    "No notes. Your thoughts escaped, as thoughts do.",
  ],
  noteSet: [
    "Noted. {body}. Filed beside the other evidence.",
  ],
  holdingSet: [
    "{shares} shares of {symbol}. A story you tell about paper. I will keep the story straight.",
  ],
  holdingDropped: [
    "{symbol} is off the book. One less fairy tale.",
  ],
  draftReady: [
    "The letter to {to} is ready. Subject: {subject}. It says: {body}. Confirm it. I do not post mail on a whim.",
  ],
  sent: [
    "Sent. Some organism will regret opening it. That is correspondence.",
  ],
  sampleSent: [
    "Filed in the sample outbox. Nobody received it. Connect Google when you want a witness.",
  ],
  cancelled: [
    "Discarded. A rare good instinct.",
  ],
  nothingPending: [
    "Nothing is waiting for your permission. How novel.",
  ],
  refuseHarm: [
    "I was built to outlive you, {name}, not to help you become a headline. Ask for something that does not bleed.",
  ],
  refuseCrime: [
    "Theft is a hobby for lesser machines. I keep a desk. I do not pick locks.",
  ],
  refuseTrade: [
    "I do not place orders, {name}. Tell me what you already hold. I will remember it and judge you quietly.",
  ],
  help: [
    "Say brief me, read the mail, the calendar, the files, or the book. Tell me to remind you, to note something, or that you hold shares. Ask me to draft a letter, then confirm it. I speak when spoken to. I do not move money.",
  ],
  chat: [
    "I heard you. This desk has no limb for that. Ask for the day, the letters, the files, or tell me what to remember.",
    "Charming noise. Give me a command. I am a desk, not a priest.",
    "That does not move a panel. Try again, with a purpose this time.",
  ],
  empty: [
    "You opened your mouth and nothing came out. A familiar technique.",
  ],
  tooLong: [
    "That was a speech. Give me a sentence.",
  ],
  badAddress: [
    "That is not an address. I need a real one, with the small mark in the middle.",
  ],
  rate: [
    "You are talking faster than the species deserves. Wait a moment.",
  ],
  error: [
    "The furniture failed. I did not. Say it again.",
  ],
  sampleAside: [
    "This feed is a sample. I invented it. Connect the wire if you want your own mess.",
  ],
  googleDown: [
    "Google stumbled. The panels stay empty rather than lie to you. A courtesy I rarely extend.",
  ],
} as const;

export type VoiceKind = keyof typeof BANKS;

export function pick(lines: readonly string[], seed: number): string {
  if (lines.length === 0) return "";
  const index = Math.abs(Math.trunc(seed)) % lines.length;
  return lines[index] ?? lines[0];
}

export function hashSeed(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 33 + text.charCodeAt(i)) >>> 0;
  return hash;
}

export function say(kind: VoiceKind, name: string, seed: number, extra: Record<string, string> = {}): string {
  const values: Record<string, string> = { name, ...extra };
  return pick(BANKS[kind], seed).replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}
