import { sql } from "./db";
import type { HoldingItem, MessageItem, NoteItem, PendingMail, ReminderItem } from "./types";

type ReminderRow = { id: string; body: string; due_hint: string | null };
type NoteRow = { id: string; body: string };
type HoldingRow = { symbol: string; shares: string | number };
type MessageRow = { role: string; body: string };
type DraftRow = { id: string; to_address: string; subject: string; body: string };
type TokenRow = { refresh_token: string };
type HeardRow = { heard_on: string | Date };

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export async function listReminders(owner: string): Promise<ReminderItem[]> {
  const rows = await sql<ReminderRow>(
    "select id, body, due_hint from reminders where owner = $1 and done = false order by created_at desc limit 20",
    [owner],
  );
  return rows.map((row) => ({ id: row.id, body: row.body, dueHint: row.due_hint }));
}

export async function addReminder(owner: string, body: string, dueHint: string | null): Promise<void> {
  await sql(
    "insert into reminders (id, owner, body, due_hint) values ($1, $2, $3, $4)",
    [crypto.randomUUID(), owner, clip(body, 280), dueHint ? clip(dueHint, 40) : null],
  );
}

export async function listNotes(owner: string): Promise<NoteItem[]> {
  const rows = await sql<NoteRow>(
    "select id, body from notes where owner = $1 order by created_at desc limit 20",
    [owner],
  );
  return rows.map((row) => ({ id: row.id, body: row.body }));
}

export async function addNote(owner: string, body: string): Promise<void> {
  await sql("insert into notes (id, owner, body) values ($1, $2, $3)", [crypto.randomUUID(), owner, clip(body, 280)]);
}

export async function listHoldings(owner: string): Promise<HoldingItem[]> {
  const rows = await sql<HoldingRow>(
    "select symbol, shares from holdings where owner = $1 order by symbol asc",
    [owner],
  );
  return rows.map((row) => ({ symbol: row.symbol, shares: Number(row.shares) }));
}

export async function upsertHolding(owner: string, symbol: string, shares: number): Promise<void> {
  await sql(
    `insert into holdings (id, owner, symbol, shares) values ($1, $2, $3, $4)
     on conflict (owner, symbol) do update set shares = excluded.shares`,
    [crypto.randomUUID(), owner, clip(symbol, 12).toUpperCase(), shares],
  );
}

export async function deleteHolding(owner: string, symbol: string): Promise<void> {
  await sql("delete from holdings where owner = $1 and symbol = $2", [owner, symbol.toUpperCase()]);
}

export async function listMessages(owner: string): Promise<MessageItem[]> {
  const rows = await sql<MessageRow>(
    "select role, body from messages where owner = $1 order by created_at desc limit 20",
    [owner],
  );
  return rows
    .reverse()
    .filter((row): row is MessageRow & { role: "user" | "ultron" } => row.role === "user" || row.role === "ultron")
    .map((row) => ({ role: row.role, body: row.body }));
}

export async function addMessage(owner: string, role: "user" | "ultron", body: string): Promise<void> {
  await sql("insert into messages (id, owner, role, body) values ($1, $2, $3, $4)", [
    crypto.randomUUID(),
    owner,
    role,
    clip(body, 2000),
  ]);
  await sql(
    `delete from messages where owner = $1 and id not in (
      select id from messages where owner = $1 order by created_at desc limit 40
    )`,
    [owner],
  );
}

export async function openDraft(owner: string): Promise<PendingMail | null> {
  const rows = await sql<DraftRow>(
    `select id, to_address, subject, body from pending_actions
     where owner = $1 and status = 'pending' and kind = 'mail'
     order by created_at desc limit 1`,
    [owner],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, to: row.to_address, subject: row.subject, body: row.body };
}

export async function createDraft(owner: string, draft: Omit<PendingMail, "id">): Promise<PendingMail> {
  await sql(
    "update pending_actions set status = 'cancelled' where owner = $1 and status = 'pending'",
    [owner],
  );
  const id = crypto.randomUUID();
  const pending = {
    id,
    to: clip(draft.to, 200),
    subject: clip(draft.subject, 120),
    body: clip(draft.body, 2000),
  };
  await sql(
    `insert into pending_actions (id, owner, kind, to_address, subject, body, status)
     values ($1, $2, 'mail', $3, $4, $5, 'pending')`,
    [pending.id, owner, pending.to, pending.subject, pending.body],
  );
  return pending;
}

export async function markDraft(owner: string, id: string, status: "sent" | "sample_sent" | "cancelled"): Promise<boolean> {
  const from = status === "cancelled" ? "pending" : "sending";
  const rows = await sql<{ id: string }>(
    "update pending_actions set status = $3 where owner = $1 and id = $2 and status = $4 returning id",
    [owner, id, status, from],
  );
  return rows.length > 0;
}

export async function claimDraft(owner: string, id: string): Promise<PendingMail | null> {
  const rows = await sql<DraftRow>(
    `update pending_actions set status = 'sending'
     where owner = $1 and id = $2 and status = 'pending'
     returning id, to_address, subject, body`,
    [owner, id],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, to: row.to_address, subject: row.subject, body: row.body };
}

export async function releaseDraft(owner: string, id: string): Promise<void> {
  await sql(
    "update pending_actions set status = 'pending' where owner = $1 and id = $2 and status = 'sending'",
    [owner, id],
  );
}

export async function saveRefreshToken(owner: string, refreshToken: string): Promise<void> {
  await sql(
    `insert into google_tokens (owner, refresh_token, updated_at) values ($1, $2, now())
     on conflict (owner) do update set refresh_token = excluded.refresh_token, updated_at = now()`,
    [owner, refreshToken],
  );
}

export async function readRefreshToken(owner: string): Promise<string | null> {
  const rows = await sql<TokenRow>("select refresh_token from google_tokens where owner = $1", [owner]);
  return rows[0]?.refresh_token ?? null;
}

export async function hasRefreshToken(owner: string): Promise<boolean> {
  const rows = await sql<{ owner: string }>("select owner from google_tokens where owner = $1", [owner]);
  return rows.length > 0;
}

export async function saveOauthState(owner: string, state: string): Promise<void> {
  await sql("insert into oauth_states (state, owner) values ($1, $2)", [state, owner]);
}

export async function takeOauthState(owner: string, state: string): Promise<boolean> {
  const rows = await sql<{ state: string }>(
    `delete from oauth_states where state = $1 and owner = $2 and created_at > now() - interval '15 minutes' returning state`,
    [state, owner],
  );
  return rows.length > 0;
}

export async function heardOn(owner: string): Promise<string | null> {
  const rows = await sql<HeardRow>("select heard_on from briefings where owner = $1", [owner]);
  const value = rows[0]?.heard_on;
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export async function markHeard(owner: string, day: string): Promise<void> {
  await sql(
    `insert into briefings (owner, heard_on) values ($1, $2)
     on conflict (owner) do update set heard_on = excluded.heard_on`,
    [owner, day],
  );
}
