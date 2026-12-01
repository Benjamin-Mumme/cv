import { loadDesk } from "../../../../lib/desk";
import { json } from "../../../../lib/http";
import { allow } from "../../../../lib/limits";
import { addMessage } from "../../../../lib/store";
import { confirmPending } from "../../../../lib/talk";
import { givenName, ownerKey, requirePerson } from "../../../../lib/viewer";
import { say } from "../../../../lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  if (!allow(`send:${ownerKey(person)}`, 10)) {
    return json({ say: say("rate", givenName(person), 1), state: null }, 429);
  }
  let requestBody: { id?: string; to?: string; subject?: string; body?: string } = {};
  try {
    const payload = (await request.json()) as { id?: unknown; to?: unknown; subject?: unknown; body?: unknown };
    requestBody = {
      id: typeof payload.id === "string" ? payload.id : undefined,
      to: typeof payload.to === "string" ? payload.to : undefined,
      subject: typeof payload.subject === "string" ? payload.subject : undefined,
      body: typeof payload.body === "string" ? payload.body : undefined,
    };
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    const line = await confirmPending(person, requestBody);
    await addMessage(ownerKey(person), "ultron", line);
    const state = await loadDesk(person);
    return json({ say: line, state: { ...state, speakBriefing: false } });
  } catch {
    return json({ say: say("error", givenName(person), 2), state: null }, 500);
  }
}
