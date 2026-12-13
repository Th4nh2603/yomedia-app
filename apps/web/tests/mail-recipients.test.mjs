import assert from "node:assert/strict";
import { test } from "node:test";
import { replyTargets } from "../src/features/mail/recipients.ts";

test("SEC-03: Reply uses Reply-To instead of From", () => {
  const message = { from: { address: "sender@company.test" }, replyTo: [{ address: "reply@company.test" }], to: [{ address: "me@company.test" }], cc: [] };
  assert.deepEqual(replyTargets(message, false, "me@company.test"), [{ address: "reply@company.test" }]);
});

test("SEC-03: Reply All retains Reply-To and other recipients but excludes own address", () => {
  const message = { from: { address: "sender@company.test" }, replyTo: [{ address: "reply@company.test" }], to: [{ address: "me@company.test" }, { address: "colleague@company.test" }], cc: [{ address: "reply@company.test" }] };
  assert.deepEqual(replyTargets(message, true, "me@company.test"), [{ address: "reply@company.test" }, { address: "colleague@company.test" }]);
});

test("ordinary Reply falls back to From when Reply-To is absent", () => {
  const message = { from: { address: "sender@company.test" }, replyTo: [], to: [], cc: [] };
  assert.deepEqual(replyTargets(message, false), [{ address: "sender@company.test" }]);
});

test("Reply-To is still shown when it points to the connected mailbox", () => {
  const message = { from: { address: "sender@company.test" }, replyTo: [{ address: "me@company.test" }], to: [], cc: [] };
  assert.deepEqual(replyTargets(message, false, "me@company.test"), [{ address: "me@company.test" }]);
});
