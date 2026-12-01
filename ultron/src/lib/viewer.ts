import { requireIdentity } from "../../cursor/identity.js";

export type Person = {
  sub: string;
  name: string;
  kind: "person";
  stage: "production" | "preview";
  simulated: boolean;
};

export function ownerKey(person: Person): string {
  return `${person.stage}:${person.sub}`;
}

export function givenName(person: Person): string {
  const first = person.name.trim().split(/\s+/)[0];
  return first || "organism";
}

export async function requirePerson(request: Request): Promise<Person | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    identity.headers.set("cache-control", "private, no-store");
    return identity;
  }
  if (!identity || identity.kind !== "person" || typeof identity.sub !== "string") {
    return Response.json(
      { error: "A person has to sit in the chair." },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return {
    sub: identity.sub,
    name: typeof identity.name === "string" ? identity.name : "",
    kind: "person",
    stage: identity.stage === "preview" ? "preview" : "production",
    simulated: identity.simulated === true,
  };
}
