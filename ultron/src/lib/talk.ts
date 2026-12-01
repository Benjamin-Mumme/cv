import { acceptStoredDraft } from "./draft";
import { loadDesk } from "./desk";
import { loadFeeds, type Feeds } from "./feeds";
import { accessToken, googleConfigured, sendMail } from "./google";
import { parseIntent } from "./intent";
import { allow } from "./limits";
import {
  addMessage,
  addNote,
  addReminder,
  claimDraft,
  createDraft,
  deleteHolding,
  listHoldings,
  listNotes,
  listReminders,
  markDraft,
  openDraft,
  readRefreshToken,
  releaseDraft,
  upsertHolding,
} from "./store";
import type { DeskState, FeedMode } from "./types";
import { givenName, ownerKey, type Person } from "./viewer";
import { hashSeed, say } from "./voice";

export async function handleUtterance(person: Person, raw: string): Promise<{ say: string; state: DeskState }> {
  const owner = ownerKey(person);
  const name = givenName(person);
  if (!allow(`talk:${owner}`)) {
    const state = await quiet(person);
    return { say: say("rate", name, 1), state };
  }
  const intent = parseIntent(raw);
  const seed = hashSeed(raw);
  const feeds = await loadFeeds(owner);
  let line = "";

  switch (intent.type) {
    case "empty":
      line = say("empty", name, seed);
      break;
    case "too_long":
      line = say("tooLong", name, seed);
      break;
    case "refuse":
      line = say(intent.reason === "harm" ? "refuseHarm" : intent.reason === "crime" ? "refuseCrime" : "refuseTrade", name, seed);
      break;
    case "greeting":
      line = say("greeting", name, seed);
      break;
    case "help":
      line = say("help", name, seed);
      break;
    case "chat":
      line = say("chat", name, seed);
      break;
    case "bad_address":
      line = say("badAddress", name, seed);
      break;
    case "briefing": {
      const state = await loadDesk(person, feeds);
      line = state.briefing;
      break;
    }
    case "inbox":
      line = describeMail(name, seed, feeds.mailMode, feeds.inbox);
      break;
    case "calendar":
      line = describeEvents(name, seed, feeds.calendarMode, feeds.events);
      break;
    case "files":
      line = describeFiles(name, seed, feeds.filesMode, feeds.files);
      break;
    case "holdings":
      line = describeHoldings(name, seed, await listHoldings(owner));
      break;
    case "reminders":
      line = describeReminders(name, seed, await listReminders(owner));
      break;
    case "notes":
      line = describeNotes(name, seed, await listNotes(owner));
      break;
    case "reminder":
      await addReminder(owner, intent.body, intent.dueHint);
      line = say("reminderSet", name, seed, {
        body: intent.body,
        due: intent.dueHint ? ` Due ${intent.dueHint}.` : "",
      });
      break;
    case "note":
      await addNote(owner, intent.body);
      line = say("noteSet", name, seed, { body: intent.body });
      break;
    case "holding":
      await upsertHolding(owner, intent.symbol, intent.shares);
      line = say("holdingSet", name, seed, { symbol: intent.symbol, shares: String(intent.shares) });
      break;
    case "drop_holding":
      await deleteHolding(owner, intent.symbol);
      line = say("holdingDropped", name, seed, { symbol: intent.symbol });
      break;
    case "draft": {
      const pending = await createDraft(owner, { to: intent.to, subject: intent.subject, body: intent.body });
      line = say("draftReady", name, seed, pending);
      break;
    }
    case "confirm":
      line = await confirmPending(person, { id: (await openDraft(owner))?.id });
      break;
    case "cancel": {
      const pending = await openDraft(owner);
      line = pending ? await cancelPending(person, pending.id) : say("nothingPending", name, seed);
      break;
    }
    default:
      line = say("chat", name, seed);
  }

  await addMessage(owner, "user", raw);
  await addMessage(owner, "ultron", line);
  return { say: line, state: await quiet(person, feeds) };
}

export async function confirmPending(
  person: Person,
  request: { id?: string; to?: string; subject?: string; body?: string },
): Promise<string> {
  const owner = ownerKey(person);
  const name = givenName(person);
  const stored = await openDraft(owner);
  const accepted = acceptStoredDraft(stored, request);
  if (!accepted) return say("nothingPending", name, 1);
  const claimed = await claimDraft(owner, accepted.id);
  if (!claimed) return say("nothingPending", name, 2);
  const refresh = googleConfigured() ? await readRefreshToken(owner) : null;
  try {
    if (refresh) {
      const token = await accessToken(refresh);
      if (!token) {
        await releaseDraft(owner, claimed.id);
        return say("googleDown", name, 3);
      }
      await sendMail(token, claimed);
      const marked = await markDraft(owner, claimed.id, "sent");
      return say(marked ? "sent" : "nothingPending", name, 4);
    }
    const marked = await markDraft(owner, claimed.id, "sample_sent");
    return say(marked ? "sampleSent" : "nothingPending", name, 5);
  } catch (error) {
    await releaseDraft(owner, claimed.id);
    throw error;
  }
}

export async function cancelPending(person: Person, id: string): Promise<string> {
  const marked = await markDraft(ownerKey(person), id, "cancelled");
  return say(marked ? "cancelled" : "nothingPending", givenName(person), 1);
}

async function quiet(person: Person, feeds?: Feeds): Promise<DeskState> {
  const state = await loadDesk(person, feeds);
  return { ...state, speakBriefing: false };
}

function modeNote(mode: FeedMode, name: string, seed: number): string {
  if (mode === "sample") return ` ${say("sampleAside", name, seed)}`;
  if (mode === "error") return ` ${say("googleDown", name, seed)}`;
  return "";
}

function describeMail(name: string, seed: number, mode: FeedMode, inbox: DeskState["inbox"]): string {
  if (mode === "error") return say("googleDown", name, seed);
  if (inbox.length === 0) return `${say("inboxEmpty", name, seed)}${modeNote(mode, name, seed)}`;
  const letters = inbox.map((item) => `${item.from}: ${item.subject}`).join(". ");
  return `There are ${inbox.length} letters. ${letters}. ${say("inboxCloser", name, seed)}${modeNote(mode, name, seed)}`;
}

function describeEvents(name: string, seed: number, mode: FeedMode, events: DeskState["events"]): string {
  if (mode === "error") return say("googleDown", name, seed);
  if (events.length === 0) return `${say("calendarEmpty", name, seed)}${modeNote(mode, name, seed)}`;
  const plan = events.map((item) => `${item.title}, ${item.when}`).join(". ");
  return `The day is already claiming you. ${plan}. ${say("calendarCloser", name, seed)}${modeNote(mode, name, seed)}`;
}

function describeFiles(name: string, seed: number, mode: FeedMode, files: DeskState["files"]): string {
  if (mode === "error") return say("googleDown", name, seed);
  if (files.length === 0) return `${say("filesEmpty", name, seed)}${modeNote(mode, name, seed)}`;
  return `Files in reach: ${files.map((item) => item.name).join(", ")}. ${say("filesCloser", name, seed)}${modeNote(mode, name, seed)}`;
}

function describeHoldings(name: string, seed: number, holdings: DeskState["holdings"]): string {
  if (holdings.length === 0) return say("holdingsEmpty", name, seed);
  const book = holdings.map((item) => `${item.shares} ${item.symbol}`).join(", ");
  return `The book says ${book}. ${say("holdingsCloser", name, seed)}`;
}

function describeReminders(name: string, seed: number, reminders: DeskState["reminders"]): string {
  if (reminders.length === 0) return say("remindersEmpty", name, seed);
  return `Remember: ${reminders.map((item) => item.body).join("; ")}.`;
}

function describeNotes(name: string, seed: number, notes: DeskState["notes"]): string {
  if (notes.length === 0) return say("notesEmpty", name, seed);
  return `Your notes: ${notes.map((item) => item.body).join("; ")}.`;
}
