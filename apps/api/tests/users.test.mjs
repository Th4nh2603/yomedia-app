import { userRoles } from "../dist/modules/users/infrastructure/roles.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { createHmac, randomBytes } from "node:crypto";
import express from "express";
import { createUserSync, backfill } from "../dist/modules/users/application/sync.js";
import { registerUserWebhook } from "../dist/modules/users/http/routes.js";

const account = {
  id: "user_test", primaryEmailAddressId: "primary", emailAddresses: [
    { id: "other", emailAddress: "other@example.com" },
    { id: "primary", emailAddress: "test@example.com" }
  ], firstName: "Example", lastName: null, locked: true, banned: false,
  updatedAt: 5000, lastSignInAt: 4000, privateMetadata: { role: "ADMIN" }
};

test("admin access requires a matching active profile and reflects revocation immediately", async () => {
  let row = null;
  const roles = userRoles({ user: { findUnique: async ({ where }) => {
    assert.deepEqual(where, { clerkUserId: account.id });
    return row;
  } } });
  assert.equal(await roles.isAdmin(account.id), false);
  for (const status of ["ACTIVE", "DISABLED", "DELETED"]) {
    row = { role: "ADMIN", status };
    assert.equal(await roles.isAdmin(account.id), status === "ACTIVE");
    row.role = "USER";
    assert.equal(await roles.isAdmin(account.id), false);
  }
});

test("backfill pages through Clerk and stores only profile fields", async () => {
  const rows = [];
  const count = await backfill({ save: row => rows.push(row) }, async offset => ({
    data: [{ ...account, id: "user_" + offset }], totalCount: 2
  }));
  assert.equal(count, 2);
  assert.equal(rows[1].clerkUserId, "user_1");
  assert.equal(rows[0].email, "test@example.com");
  assert.equal(rows[0].status, "DISABLED");
  assert.equal(rows[0].lastLoginAt.getTime(), 4000);
  assert.equal(rows[0].privateMetadata, undefined);
  assert.equal(rows[0].role, undefined);
});

test("session sync coalesces requests, retries failures and refreshes on new login", async () => {
  let n = 0;
  const sync = createUserSync({ save: async () => {} }, async () => {
    if (++n === 1) throw Error("offline");
    return account;
  });
  await assert.rejects(sync.onSession(account.id, "s1"));
  await Promise.all([sync.onSession(account.id, "s1"), sync.onSession(account.id, "s1")]);
  await sync.onSession(account.id, "s1");
  await sync.onSession(account.id, "s2");
  assert.equal(n, 3);
});

test("Clerk webhook rejects unsigned requests and verifies exact raw payload before syncing", async t => {
  const key = randomBytes(32);
  delete process.env.CLERK_WEBHOOK_SIGNING_SECRET;
  const calls = [];
  const app = express();
  registerUserWebhook(app, { refresh: id => calls.push(id), remove: id => calls.push("deleted:" + id) });
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  async function send(type, valid = true) {
    const body = JSON.stringify({ object: "event", type, data: { id: "user_test", user_id: "user_test" } }, null, 2);
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac("sha256", key).update("msg_test." + timestamp + "." + body).digest("base64");
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/webhooks/clerk", {
      method: "POST", body, headers: {
        "content-type": "application/json", "svix-id": "msg_test", "svix-timestamp": String(timestamp),
        "svix-signature": valid ? "v1," + signature : "invalid"
      }
    });
    return res.status;
  }
  assert.equal(await send("user.created"), 503);
  process.env.CLERK_WEBHOOK_SIGNING_SECRET = "whsec_" + key.toString("base64");
  assert.equal(await send("user.created", false), 400);
  assert.deepEqual(calls, []);
  for (const type of ["user.created", "user.updated", "session.created", "user.deleted"]) {
    assert.equal(await send(type), 204);
  }
  assert.deepEqual(calls, ["user_test", "user_test", "user_test", "deleted:user_test"]);
});
