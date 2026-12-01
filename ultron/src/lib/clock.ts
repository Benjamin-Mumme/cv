const ZONE = "America/Los_Angeles";

export function deskNow(now = new Date()): { day: string; label: string } {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  return { day, label: `${label} PT` };
}

export function formatWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const sameDay = deskNow(date).day === deskNow(now).day;
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONE,
    weekday: sameDay ? undefined : "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return sameDay ? `Today, ${formatted} PT` : `${formatted} PT`;
}
