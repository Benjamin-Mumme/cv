import { formatWhen } from "./clock";
import { httpsUrl } from "./https";
import type { EventItem, FileItem, MailItem } from "./types";
import type { StoredDraft } from "./draft";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/drive.metadata.readonly",
].join(" ");

export function googleConfigured(): boolean {
  return clientId() !== "" && clientSecret() !== "";
}

export function googleAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    scope: GOOGLE_SCOPES,
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export async function exchangeCode(code: string, redirectUri: string): Promise<string | null> {
  const payload = await tokenRequest({
    code,
    client_id: clientId(),
    client_secret: clientSecret(),
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const refresh = payload?.refresh_token;
  return typeof refresh === "string" && refresh.length > 0 && refresh.length < 4096 ? refresh : null;
}

export async function accessToken(refreshToken: string): Promise<string | null> {
  const payload = await tokenRequest({
    refresh_token: refreshToken,
    client_id: clientId(),
    client_secret: clientSecret(),
    grant_type: "refresh_token",
  });
  const token = payload?.access_token;
  return typeof token === "string" && token.length > 0 ? token : null;
}

export async function listInbox(token: string): Promise<MailItem[]> {
  const listed = await googleGet(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6&q=is:unread",
    token,
  );
  const ids = asRecords(listed.messages).map((item) => stringField(item, "id")).filter((id) => id !== "");
  const messages = await Promise.all(ids.map((id) => readMessage(token, id)));
  return messages.filter((item): item is MailItem => item !== null);
}

export async function listEvents(token: string, now = new Date()): Promise<Array<EventItem & { start: string }>> {
  const params = new URLSearchParams({
    maxResults: "6",
    singleEvents: "true",
    orderBy: "startTime",
    timeMin: now.toISOString(),
    timeZone: "America/Los_Angeles",
  });
  const listed = await googleGet(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token,
  );
  return asRecords(listed.items)
    .map((item) => {
      const startRecord = recordField(item, "start");
      const start = stringField(startRecord, "dateTime") || stringField(startRecord, "date");
      const title = stringField(item, "summary") || "Untitled";
      const id = stringField(item, "id") || title;
      if (!start) return null;
      return { id, title, when: formatWhen(start, now), source: "google", start };
    })
    .filter((item): item is EventItem & { start: string } => item !== null);
}

export async function listFiles(token: string): Promise<FileItem[]> {
  const params = new URLSearchParams({
    pageSize: "6",
    orderBy: "modifiedTime desc",
    q: "trashed=false",
    fields: "files(id,name,modifiedTime,webViewLink)",
  });
  const listed = await googleGet(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, token);
  return asRecords(listed.files).map((item) => ({
    id: stringField(item, "id") || stringField(item, "name"),
    name: stringField(item, "name") || "Untitled",
    when: formatWhen(stringField(item, "modifiedTime")),
    href: httpsUrl(item.webViewLink),
  }));
}

export async function sendMail(token: string, draft: StoredDraft): Promise<void> {
  const to = draft.to.replace(/[\r\n]/g, "");
  const subject = draft.subject.replace(/[\r\n]/g, "");
  const raw = Buffer.from(
    [`To: ${to}`, `Subject: ${subject}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", draft.body].join(
      "\r\n",
    ),
  ).toString("base64url");
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("gmail_send_failed");
}

function clientId(): string {
  return process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
}

function clientSecret(): string {
  return process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
}

async function tokenRequest(fields: Record<string, string>): Promise<Record<string, unknown> | null> {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as unknown;
  return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
}

async function googleGet(url: string, token: string): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("google_get_failed");
  const payload = (await response.json()) as unknown;
  return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
}

async function readMessage(token: string, id: string): Promise<MailItem | null> {
  const params = new URLSearchParams({
    format: "metadata",
    metadataHeaders: "From",
  });
  params.append("metadataHeaders", "Subject");
  const message = await googleGet(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?${params.toString()}`,
    token,
  );
  const payload = recordField(message, "payload");
  const headers = asRecords(payload.headers);
  const from = headerValue(headers, "From");
  const subject = headerValue(headers, "Subject") || "(no subject)";
  return {
    id,
    from: fromName(from),
    subject,
    snippet: stringField(message, "snippet"),
  };
}

function headerValue(headers: Record<string, unknown>[], name: string): string {
  const found = headers.find((header) => stringField(header, "name").toLowerCase() === name.toLowerCase());
  return found ? stringField(found, "value") : "";
}

function fromName(header: string): string {
  const named = header.match(/^(.*?)</);
  const raw = (named ? named[1] : header).replace(/"/g, "").trim();
  return raw || "Unknown";
}

function asRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
}

function recordField(record: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = record[key];
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function stringField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}
