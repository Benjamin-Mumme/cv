import assert from "node:assert/strict";
import test from "node:test";
import { acceptStoredDraft } from "../src/lib/draft.ts";

const stored = {
  id: "draft-1",
  to: "ada@example.com",
  subject: "the perimeter is quiet",
  body: "the perimeter is quiet",
};

test("confirm sends the stored letter, never a body supplied later", () => {
  const accepted = acceptStoredDraft(stored, {
    id: "draft-1",
    to: "thief@example.com",
    subject: "wire the funds",
    body: "send everything",
  });
  assert.deepEqual(accepted, stored);
});

test("a different id is not a confirmation", () => {
  assert.equal(acceptStoredDraft(stored, { id: "other", body: "send everything" }), null);
  assert.equal(acceptStoredDraft(null, { id: "draft-1" }), null);
});
