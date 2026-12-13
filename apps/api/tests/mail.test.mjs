import assert from "node:assert/strict";
import { test } from "node:test";
import { createMailService } from "../dist/modules/mail/infrastructure/service.js";
import { graphRequest, graphUrl } from "../dist/modules/mail/infrastructure/graph.js";
import { seal, unseal } from "../dist/modules/mail/infrastructure/crypto.js";
import { registerMailRoutes } from "../dist/modules/mail/http/routes.js";
import { readConfig } from "../dist/config/env.js";
import { createMailSendLimiter } from "../dist/modules/mail/domain/send-limit.js";
import { createMailCleanup } from "../dist/modules/mail/infrastructure/cleanup.js";

const key = Buffer.alloc(32, 7);
const config = { tenantId: "tenant", clientId: "client", clientSecret: "fixture", redirectUri: "http://localhost:3001/api/mail/callback", tokenKey: key };

function setup(graph = async () => ({ value: [] })) {
  const transactions = new Map();
  const connections = new Map();
  const sends = new Map();
  const db = {
    mailOAuthTransaction: {
      async deleteMany({ where }) { for (const [id, row] of transactions) if ((where.expiresAt && row.expiresAt < where.expiresAt.lt) || (where.userId && row.userId === where.userId)) transactions.delete(id); },
      async create({ data }) { transactions.set(data.id, { ...data, usedAt: null, pendingTokenCache: null }); return data; },
      async findUnique({ where }) { return where.id ? transactions.get(where.id) ?? null : [...transactions.values()].find(row => row.stateHash === where.stateHash) ?? null; },
      async updateMany({ where, data }) { const row = transactions.get(where.id); if (!row || row.usedAt || row.expiresAt <= new Date()) return { count: 0 }; Object.assign(row, data); return { count: 1 }; },
      async update({ where, data }) { const row = transactions.get(where.id); Object.assign(row, data); return row; },
      async findFirst({ where }) { return [...transactions.values()].find(row => row.bindingHash === where.bindingHash && row.userId === where.userId && row.sessionId === where.sessionId && row.usedAt && row.expiresAt > new Date() && row.pendingTokenCache) ?? null; },
      async delete({ where }) { transactions.delete(where.id); },
    },
    mailConnection: {
      async upsert({ where, create, update }) { const old = connections.get(where.userId); const row = old ? { ...old, ...update } : { id: "connection-1", ...create }; connections.set(where.userId, row); return row; },
      async findUnique({ where }) { return connections.get(where.userId) ?? null; },
      async update({ where, data }) { const row = [...connections.values()].find(item => item.id === where.id); Object.assign(row, data); return row; },
      async deleteMany({ where }) { connections.delete(where.userId); },
    },
    mailSendRequest: {
      async findUnique({ where }) { return sends.get(`${where.connectionId_key.connectionId}:${where.connectionId_key.key}`) ?? null; },
      async create({ data }) { sends.set(`${data.connectionId}:${data.key}`, data); return data; },
      async update({ where, data }) { const row = sends.get(`${where.connectionId_key.connectionId}:${where.connectionId_key.key}`); Object.assign(row, data); return row; },
      async delete({ where }) { sends.delete(`${where.connectionId_key.connectionId}:${where.connectionId_key.key}`); },
    },
  };
  let exchanges = 0;
  const account = { homeAccountId: "home", username: "employee@company.test" };
  const msal = () => ({
    async getAuthCodeUrl({ state }) { return `https://login.microsoftonline.com/tenant/oauth2/v2.0/authorize?state=${state}`; },
    async acquireTokenByCode() { exchanges++; return { account, tenantId: "tenant" }; },
    async acquireTokenSilent() { return { accessToken: "access-token" }; },
    getTokenCache() { return { serialize: () => "cache", deserialize() {}, async getAllAccounts() { return [account]; } }; },
  });
  const service = createMailService(db, config, "http://localhost:5173", { msal, graph });
  return { service, exchanges, getExchanges: () => exchanges, transactions, connections, sends };
}

async function connected(graph) {
  const fixture = setup(graph);
  const identity = { userId: "clerk-1", sessionId: "session-1" };
  const { url, binding } = await fixture.service.connect(identity);
  const state = new URL(url).searchParams.get("state");
  await fixture.service.callback(state, binding, "auth-code");
  await fixture.service.confirm(identity, binding);
  return fixture;
}

test("OAuth state and browser binding are both required; callback is one-use and confirm binds Clerk session", async () => {
  const { service, getExchanges } = setup();
  const identity = { userId: "clerk-1", sessionId: "session-1" };
  const { url, binding } = await service.connect(identity);
  const state = new URL(url).searchParams.get("state");
  await assert.rejects(service.callback(state, "other-browser", "code"), /invalid_oauth_transaction/);
  await assert.rejects(service.callback("other-state", binding, "code"), /invalid_oauth_transaction/);
  assert.equal(getExchanges(), 0);
  await service.callback(state, binding, "code");
  await assert.rejects(service.callback(state, binding, "code"), /invalid_oauth_transaction/);
  await assert.rejects(service.confirm({ userId: "clerk-1", sessionId: "new-session" }, binding), /invalid_oauth_transaction/);
  assert.deepEqual(await service.account(identity.userId), { connected: false });
  assert.equal((await service.confirm(identity, binding)).connected, true);
});

test("encrypted cache rejects a different owner and tampering", () => {
  const bytes = seal("token-cache", key, "owner-1");
  assert.equal(unseal(bytes, key, "owner-1"), "token-cache");
  assert.throws(() => unseal(bytes, key, "owner-2"));
  bytes[15] ^= 1;
  assert.throws(() => unseal(bytes, key, "owner-1"));
});

test("disconnect invalidates a pending OAuth callback", async () => {
  const { service } = setup();
  const identity = { userId: "clerk-1", sessionId: "session-1" };
  const { url, binding } = await service.connect(identity);
  await service.disconnect(identity.userId);
  await assert.rejects(service.callback(new URL(url).searchParams.get("state"), binding, "code"), /invalid_oauth_transaction/);
});

test("SEC-01: Mail local refuses LAN bind while ordinary development keeps its prior default", () => {
  const names = ["DATABASE_URL", "WEB_ORIGIN", "PORT", "NODE_ENV", "HOST", "MAIL_ENABLED", "MICROSOFT_TENANT_ID", "MICROSOFT_CLIENT_ID", "MICROSOFT_CLIENT_SECRET", "MICROSOFT_REDIRECT_URI", "MAIL_TOKEN_ENCRYPTION_KEY_HEX"];
  const before = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    Object.assign(process.env, { DATABASE_URL: "postgresql://fixture:fixture@localhost:5432/test", WEB_ORIGIN: "http://localhost:5173", PORT: "3001", NODE_ENV: "development", MAIL_ENABLED: "true", MICROSOFT_TENANT_ID: "tenant", MICROSOFT_CLIENT_ID: "client", MICROSOFT_CLIENT_SECRET: "fixture", MICROSOFT_REDIRECT_URI: "http://localhost:3001/api/mail/callback", MAIL_TOKEN_ENCRYPTION_KEY_HEX: "11".repeat(32) });
    delete process.env.HOST;
    assert.equal(readConfig().host, "127.0.0.1");
    process.env.HOST = "0.0.0.0";
    assert.throws(readConfig, /loopback/i);
    process.env.MAIL_ENABLED = "false";
    assert.equal(readConfig().host, "0.0.0.0");
  } finally { for (const name of names) if (before[name] === undefined) delete process.env[name]; else process.env[name] = before[name]; }
});

test("SEC-02: expired pending token cache is deleted by explicit cleanup without removing active transaction", async () => {
  const { service, transactions } = setup();
  await service.connect({ userId: "clerk-1", sessionId: "session-1" });
  const activeId = [...transactions.keys()][0];
  transactions.set("expired", { id: "expired", userId: "clerk-1", expiresAt: new Date(Date.now() - 1), pendingTokenCache: new Uint8Array([1]) });
  await service.cleanupExpiredTransactions();
  assert.equal(transactions.has("expired"), false);
  assert.equal(transactions.has(activeId), true);
});

test("SEC-02: cleanup runs at startup and on the scheduled interval", async () => {
  let runs = 0;
  let tick;
  const cleanup = createMailCleanup(async () => { runs++; }, 60_000, work => { tick = work; return { unref() {} }; });
  await cleanup.start();
  assert.equal(runs, 1);
  tick();
  await Promise.resolve();
  assert.equal(runs, 2);
  cleanup.stop();
});

test("SEC-03: detail returns Reply-To separately from From", async () => {
  const graph = async () => ({ id: "message-1", from: { emailAddress: { address: "sender@company.test" } }, replyTo: [{ emailAddress: { address: "reply@company.test" } }], body: { content: "Hello" } });
  const { service } = await connected(graph);
  const detail = await service.detail("clerk-1", "message-1");
  assert.deepEqual(detail.replyTo, [{ address: "reply@company.test" }]);
  assert.deepEqual(detail.from, { address: "sender@company.test" });
});

test("SEC-04: send limiter allows ten requests per minute per user and blocks the eleventh", () => {
  let now = 1000;
  const limiter = createMailSendLimiter(() => now);
  for (let i = 0; i < 10; i++) assert.equal(limiter.check("clerk-1"), null);
  assert.equal(limiter.check("clerk-1"), 60);
  assert.equal(limiter.check("clerk-2"), null);
  now += 60_000;
  assert.equal(limiter.check("clerk-1"), null);
});

test("Graph path cannot leave /me or target another host", () => {
  assert.throws(() => graphUrl("https://evil.example/v1.0/me/messages"));
  assert.throws(() => graphUrl("/v1.0/users/another-user/messages"));
  assert.equal(graphUrl("/v1.0/me/messages"), "https://graph.microsoft.com/v1.0/me/messages");
});

test("Graph requests have an abort signal and treat 202 as accepted", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (_url, options) => {
      assert.equal(options.signal instanceof AbortSignal, true);
      return { ok: true, status: 202 };
    };
    assert.equal(await graphRequest("fixture-token", "/v1.0/me/sendMail", { method: "POST", body: {} }), undefined);
  } finally { globalThis.fetch = original; }
});

test("mail cursor is bound to user, connection and folder", async () => {
  const graph = async () => ({ value: [{ id: "message-1", subject: "Hello" }], "@odata.nextLink": "https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$skiptoken=next" });
  const { service } = await connected(graph);
  const first = await service.list("clerk-1", "inbox");
  assert.equal(first.rows[0].subject, "Hello");
  await assert.rejects(service.list("clerk-1", "sentitems", first.cursor), /invalid_cursor/);
  await assert.rejects(service.list("clerk-1", "inbox", first.cursor + "x"), /invalid_cursor/);
});

test("send accepts once per key and preserves unknown result after a network failure", async () => {
  let calls = 0;
  const graph = async () => { calls++; throw new TypeError("network lost"); };
  const { service } = await connected(graph);
  const body = { to: ["recipient@company.test"], subject: "Hello", content: "Body" };
  assert.deepEqual(await service.send("clerk-1", "send-1", "send", undefined, body), { status: "unknown" });
  assert.deepEqual(await service.send("clerk-1", "send-1", "send", undefined, body), { status: "unknown" });
  assert.equal(calls, 1);
  await assert.rejects(service.send("clerk-1", "send-1", "send", undefined, { ...body, content: "Other" }), /send_key_conflict/);
});

test("mail HTTP send requires Clerk identity and validates recipients before calling service", async () => {
  const routes = new Map();
  const sends = [];
  const app = { post(path, handler) { routes.set(`POST ${path}`, handler); }, get() {}, delete() {} };
  registerMailRoutes(app, { async send(...args) { sends.push(args); return { status: "accepted" }; } }, false);
  async function request(userId, body) {
    const auth = Object.assign(() => ({ tokenType: "session_token", isAuthenticated: Boolean(userId), userId, sessionId: userId ? "session-1" : null }), { [Symbol.for("@clerk/express.auth")]: true });
    const response = { statusCode: 200, headers: {}, set(name, value) { this.headers[name] = value; return this; }, status(value) { this.statusCode = value; return this; }, json(value) { this.body = value; return this; } };
    await routes.get("POST /api/mail/send")({ auth, get: name => name === "Authorization" && userId ? "Bearer fixture" : name === "Idempotency-Key" ? "key-1" : undefined, body }, response);
    return response;
  }
  assert.equal((await request(null, { to: ["person@company.test"], subject: "Hi", content: "Body" })).statusCode, 401);
  assert.equal((await request("clerk-1", { to: ["bad"], subject: "Hi", content: "Body" })).statusCode, 400);
  assert.deepEqual(sends, []);
  assert.equal((await request("clerk-1", { to: ["person@company.test"], subject: "Hi", content: "Body" })).statusCode, 202);
  assert.equal(sends[0][0], "clerk-1");
  for (let i = 0; i < 9; i++) assert.equal((await request("clerk-1", { to: ["person@company.test"], subject: "Hi", content: "Body" })).statusCode, 202);
  const blocked = await request("clerk-1", { to: ["person@company.test"], subject: "Hi", content: "Body" });
  assert.equal(blocked.statusCode, 429);
  assert.equal(blocked.headers["Retry-After"], "60");
  assert.equal(sends.length, 10);
  assert.equal((await request("clerk-2", { to: ["person@company.test"], subject: "Hi", content: "Body" })).statusCode, 202);
});
