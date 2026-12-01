import { loadDesk } from "../../../../lib/desk";
import { json } from "../../../../lib/http";
import { addMessage } from "../../../../lib/store";
import { cancelPending } from "../../../../lib/talk";
import { givenName, ownerKey, requirePerson } from "../../../../lib/viewer";
import { say } from "../../../../lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  let id = "";
  try {
    const payload = (await request.json()) as { id?: unknown };
    id = typeof payload.id === "string" ? payload.id : "";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    const line = await cancelPending(person, id);
    await addMessage(ownerKey(person), "ultron", line);
    const state = await loadDesk(person);
    return json({ say: line, state: { ...state, speakBriefing: false } });
  } catch {
    return json({ say: say("error", givenName(person), 3), state: null }, 500);
  }
}
