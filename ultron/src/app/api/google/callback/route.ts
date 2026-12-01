import { exchangeCode } from "../../../../lib/google";
import { deskRedirect } from "../../../../lib/http";
import { saveRefreshToken, takeOauthState } from "../../../../lib/store";
import { ownerKey, requirePerson } from "../../../../lib/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const person = await requirePerson(request);
  if (person instanceof Response) return person;
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(state) || code.length < 4 || code.length > 2048) return deskRedirect("denied");
  const owner = ownerKey(person);
  if (!(await takeOauthState(owner, state))) return deskRedirect("denied");
  const redirectUri = new URL("/api/google/callback", request.url).toString();
  const refresh = await exchangeCode(code, redirectUri);
  if (!refresh) return deskRedirect("missing");
  await saveRefreshToken(owner, refresh);
  return deskRedirect("connected");
}
