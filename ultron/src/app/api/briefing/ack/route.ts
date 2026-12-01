import { deskNow } from "../../../../lib/clock";
import { json } from "../../../../lib/http";
import { markHeard } from "../../../../lib/store";
import { ownerKey, requirePerson } from "../../../../lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  await markHeard(ownerKey(person), deskNow().day);
  return json({ ok: true });
}
