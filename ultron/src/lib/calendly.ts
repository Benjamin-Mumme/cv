import { formatWhen } from "./clock";

export type CalendlyEvent = {
  id: string;
  title: string;
  when: string;
  source: "calendly";
  start: string;
};

export function calendlyConfigured(): boolean {
  return (process.env.CALENDLY_TOKEN?.trim() ?? "") !== "";
}

export async function listCalendlyEvents(now = new Date()): Promise<CalendlyEvent[]> {
  const token = process.env.CALENDLY_TOKEN?.trim() ?? "";
  if (!token) return [];
  const me = await calendlyGet("https://api.calendly.com/users/me", token);
  const resource = recordField(me, "resource");
  const user = stringField(resource, "uri");
  if (!user.startsWith("https://api.calendly.com/")) return [];
  const params = new URLSearchParams({
    user,
    status: "active",
    sort: "start_time:asc",
    count: "6",
    min_start_time: now.toISOString(),
  });
  const listed = await calendlyGet(`https://api.calendly.com/scheduled_events?${params.toString()}`, token);
  return asRecords(listed.collection)
    .map((item) => {
      const start = stringField(item, "start_time");
      const title = stringField(item, "name") || "Calendly";
      if (!start) return null;
      return {
        id: stringField(item, "uri") || title,
        title,
        when: formatWhen(start, now),
        source: "calendly" as const,
        start,
      };
    })
    .filter((item): item is CalendlyEvent => item !== null);
}

async function calendlyGet(url: string, token: string): Promise<Record<string, unknown>> {
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("calendly_failed");
  const payload = (await response.json()) as unknown;
  return payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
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
