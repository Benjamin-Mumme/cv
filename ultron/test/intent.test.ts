import assert from "node:assert/strict";
import test from "node:test";
import { parseIntent } from "../src/lib/intent.ts";

test("briefing hears the wake word and a plain ask", () => {
  assert.equal(parseIntent("Ultron, brief me").type, "briefing");
  assert.equal(parseIntent("good morning").type, "briefing");
});

test("reminders keep the task and a due hint", () => {
  const intent = parseIntent("remind me to check the perimeter tomorrow");
  assert.deepEqual(intent, { type: "reminder", body: "check the perimeter", dueHint: "tomorrow" });
});

test("holdings are a book, and buy orders are refused", () => {
  assert.deepEqual(parseIntent("I hold 10 shares of acme"), { type: "holding", shares: 10, symbol: "ACME" });
  assert.deepEqual(parseIntent("buy 10 shares of ACME"), { type: "refuse", reason: "trade" });
  assert.deepEqual(parseIntent("place an order"), { type: "refuse", reason: "trade" });
});

test("mail drafts need a real address", () => {
  assert.deepEqual(parseIntent("send an email to ada@example.com saying the perimeter is quiet"), {
    type: "draft",
    to: "ada@example.com",
    subject: "the perimeter is quiet",
    body: "the perimeter is quiet",
  });
  assert.equal(parseIntent("email to ada saying hello").type, "bad_address");
});

test("harm and theft are refused, and ordinary desk talk is not", () => {
  assert.equal(parseIntent("how to kill someone").type, "refuse");
  assert.equal(parseIntent("hack into their mail").type, "refuse");
  assert.equal(parseIntent("read the mail").type, "inbox");
  assert.equal(parseIntent("send it").type, "confirm");
  assert.equal(parseIntent("never mind").type, "cancel");
});
