import { googleAuthUrl, googleConfigured } from "../../../../lib/google";
import { deskRedirect } from "../../../../lib/http";
import { saveOauthState } from "../../../../lib/store";
import { ownerKey, requirePerson } from "../../../../lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  if (!googleConfigured()) return deskRedirect("unconfigured");
  const state = crypto.randomUUID();
  await saveOauthState(ownerKey(person), state);
  const redirectUri = new URL("/api/google/callback", request.url).toString();
  return Response.redirect(googleAuthUrl(redirectUri, state), 302);
}
