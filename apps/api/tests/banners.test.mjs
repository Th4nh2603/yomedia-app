import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import express from "express";
import { registerBanners } from "../dist/modules/banners/http/routes.js";
import { createBanners } from "../dist/modules/banners/application/service.js";
import { bannerStorage } from "../dist/modules/banners/infrastructure/storage.js";
import { createDemoSource } from "../dist/modules/banners/infrastructure/demoSource.js";

test("Ad Demo maps only configured roots and encodes directory segments", () => {
  const source = createDemoSource('{"env":"https://cdn.example.test/pub/"}');
  assert.equal(source("env", "/demo/A #1"), "https://cdn.example.test/pub/demo/A%20%231");
  assert.equal(source("env", "/"), "https://cdn.example.test/pub");
  assert.equal(source("other", "/demo"), undefined);
  assert.equal(source("env", "/../demo"), undefined);
  assert.throws(() => createDemoSource('{"env":"sftp://example.test/"}'));
});

test("offline replay, ownership, partial publication, rejection and cleanup", async t => {
  const root = await mkdtemp(join(tmpdir(), "review-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const rows = new Map(), sent = [];
  let fail = true, admin = true, infected = false, deleteFails = false, scanning = false;
  const storage = bannerStorage(root);
  const service = createBanners({
    demoSource: (server, path) => server === "env" ? "https://media.example.test" + path : undefined,
    repo: {
      published: async owner => [...rows.values()].filter(row => !owner || row.ownerId === owner),
      find: async id => structuredClone(rows.get(id)),
      existing: async (owner, key) => [...rows.values()].find(r => r.ownerId === owner && r.clientId === key),
      save: async row => rows.set(row.id, structuredClone(row)),
      list: async owner => ({ rows: [...rows.values()].filter(r => !owner || owner === r.ownerId), pending: 0 }),
      cleanup: async () => [...rows.values()].filter(r => r.cleanup).map(r => r.id),
      cleaned: async id => { rows.get(id).cleanup = false; },
      count: async () => 0
    },
    storage: { ...storage, remove: async id => { if (deleteFails) throw Error(); await storage.remove(id); } },
    scan: async () => { if (!scanning) throw Error(); return !infected; },
    uuid: randomUUID, lock: (_, fn) => fn(new AbortController().signal),
    server: async () => ({ name: "demo", rootDirectory: "/public", host: "example.org", port: 22, username: "a", hostFingerprint: "key" }),
    upload: async (_, __, path) => {
      if (fail && path.endsWith(".html")) throw Error("FILE_EXISTS");
      sent.push(path);
    }
  });
  const app = express();
  app.use(express.json());
  registerBanners(app, service, async id => admin && id === "admin", async () => true, req => req.get("user"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/api/banners";
  const send = (user, path, body) => fetch(base + path, {
    method: body ? "POST" : "GET", headers: { ...(user && { user }), ...(body && !(body instanceof FormData) && { "Content-Type": "application/json" }) },
    body: body instanceof FormData ? body : JSON.stringify(body)
  });
  const submit = (key, name = "test.html") => {
    const form = new FormData();
    form.append("names", JSON.stringify([name, "test.js"]));
    form.append("files", new Blob(["<p>demo</p>"]), "0");
    form.append("files", new Blob(["demo()"]), "1");
    return send("owner", "/" + key, form);
  };
  assert.equal((await send(null, "")).status, 401);
  assert.equal((await send("owner", "/admin")).status, 403);
  assert.equal((await submit(randomUUID(), "../test.html")).status, 400);
  assert.equal((await submit(randomUUID())).status, 503);
  assert.equal(rows.size, 0);
  scanning = true;
  infected = true;
  assert.equal((await submit(randomUUID())).status, 422);
  infected = false;
  const key = randomUUID();
  const { id } = await (await submit(key)).json();
  assert.ok(id);
  assert.equal((await (await submit(key)).json()).id, id);
  assert.equal((await (await send("other", "")).json()).rows.length, 0);
  const path = "/admin/" + id;
  assert.equal((await send("owner", path + "/files/0")).status, 403);
  assert.equal(await (await send("admin", path + "/files/0")).text(), "<p>demo</p>");
  const target = { server: "env", directory: "/ads" };
  const longPath = "/".concat(("a".repeat(254) + "/").repeat(7), "a".repeat(254));
  assert.equal((await send("admin", path + "/publish", { ...target, directory: longPath })).status, 400);
  assert.deepEqual(sent, []);
  assert.equal((await send("admin", path + "/publish", target)).status, 409);
  assert.equal(rows.get(id).status, "partial");
  assert.deepEqual(await (await send("owner", "/published")).json(), []);
  assert.equal((await send("admin", path + "/reject", {})).status, 409);
  assert.equal((await send("admin", path + "/publish", { ...target, directory: "/else" })).status, 409);
  fail = false;
  assert.equal((await send("admin", path + "/publish", { ...target, overwrite: ["test.html"] })).status, 200);
  assert.deepEqual(sent, ["/ads/test.js", "/ads/test.html"]);
  assert.equal(rows.get(id).status, "published");
  const published = await (await send("owner", "/published")).json();
  assert.deepEqual(published, [{ id, source: "https://media.example.test/ads", html: "test.html",
    videos: [], publishedAt: rows.get(id).updatedAt }]);
  assert.deepEqual(await (await send("other", "/published?banner=" + id)).json(), []);
  assert.deepEqual(await (await send("admin", "/published")).json(), published);
  assert.equal((await send(null, "/published")).status, 401);
  assert.deepEqual(await readdir(root), []);
  const other = (await (await submit(randomUUID())).json()).id;
  const reject = () => send("admin", "/admin/" + other + "/reject", {});
  admin = false;
  assert.equal((await reject()).status, 403);
  admin = true;
  deleteFails = true;
  assert.equal((await reject()).status, 200);
  assert.equal(rows.get(other).cleanup, true);
  deleteFails = false;
  await service.cleanup();
  assert.deepEqual(await readdir(root), []);
  assert.equal(rows.get(other).reason, undefined);
  const decision = rows.get(other).history.at(-1);
  assert.equal(decision.action, "rejected");
  assert.equal(decision.admin, "admin");
  assert.ok(decision.at);
  assert.equal(decision.detail, undefined);
  assert.equal(rows.get(other).status, "rejected");
  assert.deepEqual(await (await send("owner", "/published")).json(), published);
  assert.equal((await send("admin", "/admin/" + other + "/files/0")).status, 409);
});
