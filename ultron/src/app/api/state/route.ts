import { loadDesk } from "../../../lib/desk";
import { json } from "../../../lib/http";
import { requirePerson } from "../../../lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  try {
    return json(await loadDesk(person));
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}
