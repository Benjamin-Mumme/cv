import { json } from "../../../lib/http";
import { allow } from "../../../lib/limits";
import { handleUtterance } from "../../../lib/talk";
import { givenName, ownerKey, requirePerson } from "../../../lib/viewer";
import { say } from "../../../lib/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  if (!allow(`route:${ownerKey(person)}`)) {
    return json({ say: say("rate", givenName(person), 1), state: null }, 429);
  }
  let text = "";
  try {
    const payload = (await request.json()) as { text?: unknown };
    text = typeof payload.text === "string" ? payload.text : "";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    return json(await handleUtterance(person, text));
  } catch {
    return json({ say: say("error", givenName(person), 1), state: null }, 500);
  }
}
