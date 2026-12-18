import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { randomUUID, randomBytes } from "node:crypto";
import express from "express";
import { registerSftpRoutes } from "../dist/modules/sftp/http/routes.js";
import { createSftpService } from "../dist/modules/sftp/application/service.js";
import { environmentConnection, resolveDirectory, sftpClient } from "../dist/modules/sftp/infrastructure/client.js";

const input = {
  name: "Test", host: "storage.test", port: 22, username: "reader", authType: "PASSWORD",
  secret: randomUUID(), hostFingerprint: "SHA256:" + "a".repeat(43), isEnabled: true, rootDirectory: "/public"
};
process.env.SFTP_MANAGER_ALLOWED_HOSTS = input.host;
process.env.SFTP_MANAGER_ALLOWED_PORTS = "22,2222";
process.env.SFTP_MANAGER_KEY_VERSION = "1";
process.env.SFTP_MANAGER_KEY_V1_HEX = randomBytes(32).toString("hex");

test("admin routes reject guests, users and revoked admins, hide secrets and confine listings", async t => {
  const app = express();
  app.use(express.json());
  let row, admin = false, calls = 0;
  const logs = [];
  const service = createSftpService({
    all: () => row ? [row] : [], find: id => row?.id === id ? row : null,
    save: (data, event) => { row = data; logs.push(event); },
    remove: () => { row = undefined; },
    record: event => logs.push(event)
  }, { ...sftpClient, list: (_, secret, path) => {
    calls++;
    assert.equal(secret, input.secret);
    return { path, items: [] };
  } }, randomUUID);
  registerSftpRoutes(app, service, async () => admin, req => req.get("x-user") ?? null);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/admin/sftp/connections";
  const call = (path, method = "GET", data) => fetch(url + path, {
    method, headers: { "x-user": "user", "content-type": "application/json" }, body: JSON.stringify(data)
  });
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await call("", "POST", input)).status, 403);
  admin = true;
  assert.equal((await call("/test", "POST", { ...input, host: "other.test" })).status, 403);
  assert.equal((await call("/test", "POST", { ...input, port: 80 })).status, 403);
  assert.equal(calls, 0);
  const created = await call("", "POST", input);
  assert.equal(created.status, 201);
  const result = await created.json();
  assert.equal(result.encryptedSecret, undefined);
  assert.equal(result.secret, undefined);
  assert.equal(row.encryptedSecret.includes(Buffer.from(input.secret)), false);
  assert.throws(() => sftpClient.open({ ...row, username: "changed" }));
  const path = "/" + result.id;
  assert.deepEqual(await (await call("")).json(), [result]);
  assert.equal((await call(path, "PATCH", { ...input, secret: undefined, port: 2222 })).status, 400);
  assert.equal((await call(path, "PATCH", { ...input, secret: undefined, name: "edited" })).status, 200);
  assert.equal((await call(path + "/test", "POST")).status, 200);
  for (const invalid of ["/../etc", "relative", "/a/./b", "/a\\b", "//"]) {
    assert.equal((await call(path + "/list?path=" + encodeURIComponent(invalid))).status, 400);
  }
  assert.equal((await call(path + "/list?path=/abc")).status, 200);
  assert.equal(calls, 2);
  admin = false;
  assert.equal((await call(path + "/list")).status, 403);
  assert.equal((await call(path, "DELETE")).status, 403);
  admin = true;
  assert.equal((await call(path, "DELETE")).status, 200);
  assert.equal((await call(path)).status, 404);
  assert.equal(JSON.stringify(logs).includes(input.secret), false);
});
test("directory traversal checks each component and canonical destination", async () => {
  const client = { exists: p => p.endsWith("/link") ? "l" : "d", realPath: p => p };
  assert.equal(await resolveDirectory(client, "/public", "/a/b"), "/public/a/b");
  await assert.rejects(resolveDirectory(client, "/public", "/link/b"), /DIRECTORY/);
  await assert.rejects(resolveDirectory({ ...client, realPath: () => "/outside" }, "/public", "/a"), /DIRECTORY/);
});


test("environment connection is fixed, secret-free and read-only", async () => {
  const env = { SFTP_HOST: "fixed.test", SFTP_USERNAME: "reader", SFTP_DIRECTORY: "/public/",
    SFTP_HOST_FINGERPRINT: input.hostFingerprint, SFTP_PASSWORD: input.secret };
  assert.equal(environmentConnection({}), undefined);
  const options = environmentConnection(env);
  const manager = environmentConnection({ ...env, SFTP_MANAGER_ROOT: "/media/yomedia/" });
  assert.equal(manager.settings.rootDirectory, "/media/yomedia");
  assert.equal(options.settings.rootDirectory, "/public");
  const events = [];
  const repo = { all: async () => [], record: async event => events.push(event) };
  const service = createSftpService(repo, sftpClient, randomUUID, {
    ...options, list: async path => ({ path, items: [] })
  });
  const [server] = await service.all();
  assert.equal(server.source, "env");
  assert.equal(server.rootDirectory, "/public");
  assert.equal(JSON.stringify(server).includes(input.secret), false);
  assert.deepEqual(await service.get("env"), server);
  await assert.rejects(service.save("admin", input, "env"), /READ_ONLY/);
  await assert.rejects(service.remove("admin", "env"), /READ_ONLY/);
  await assert.rejects(service.browse("admin", "env", "/../outside", false), /INVALID/);
  await service.browse("admin", "env", "/", true, { host: "other.test" });
  assert.equal((await service.get("env")).lastTestSuccess, true);
  assert.equal((await service.browse("admin", "env", "/images", false)).path, "/images");
  assert.equal(events.length, 2);
  assert.equal(JSON.stringify(events).includes(input.secret), false);
  const key = environmentConnection({ ...env, SFTP_PASSWORD: "", SFTP_PRIVATE_KEY_PATH: "hidden-key-path" });
  const view = await createSftpService(repo, sftpClient, randomUUID, key).get("env");
  assert.equal(view.authType, "PRIVATE_KEY");
  assert.equal(JSON.stringify(view).includes("hidden-key-path"), false);
});

test("loopback SSH handshake verifies pinned fingerprint and lists remote files", { timeout: 12000 }, async t => {
  const { createRequire } = await import("node:module");
  const { createHash } = await import("node:crypto");
  const require = createRequire(import.meta.url);
  const { Server, utils } = createRequire(require.resolve("ssh2-sftp-client"))("ssh2");
  const keys = utils.generateKeyPairSync("ed25519");
  const pin = createHash("sha256").update(utils.parseKey(keys.public).getPublicSSH()).digest("base64").replace(/=+$/, "");
  const server = new Server({ hostKeys: [keys.private] }, client => {
    client.on("error", () => {});
    client.on("authentication", ctx => {
      if (ctx.method === "password" && ctx.password === input.secret) ctx.accept();
      else ctx.reject();
    });
    client.on("ready", () => client.on("session", accept => {
      accept().on("sftp", open => {
        const stream = open();
        const attrs = { mode: 0o40755, size: 0, uid: 0, gid: 0, atime: 1, mtime: 1 };
        stream.on("LSTAT", id => stream.attrs(id, attrs));
        stream.on("REALPATH", (id, path) => stream.name(id, [{ filename: path, longname: path, attrs }]));
        stream.on("OPENDIR", (id, path) => path === "/public" ? stream.handle(id, Buffer.from("d")) : stream.status(id, 2));
        let done = false;
        stream.on("READDIR", id => {
          if (done) return stream.status(id, 1);
          done = true;
          stream.name(id, [{ filename: "images", longname: "drwxr-xr-x 1 test test 0 Jan 1 2026 images", attrs }]);
        });
        stream.on("CLOSE", id => stream.status(id, 0));
      });
    }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const settings = { ...input, host: "127.0.0.1", port: server.address().port };
  process.env.SFTP_MANAGER_ALLOWED_HOSTS = settings.host;
  process.env.SFTP_MANAGER_ALLOWED_PORTS = String(settings.port);
  await assert.rejects(sftpClient.list(settings, input.secret, "/"), /REMOTE/);
  const result = await sftpClient.list({ ...settings, hostFingerprint: "SHA256:" + pin }, input.secret, "/");
  assert.equal(result.items[0].name, "images");
  assert.equal(result.items[0].type, "directory");
  process.env.SFTP_MANAGER_ALLOWED_HOSTS = "";
  await assert.rejects(sftpClient.list(settings, input.secret, "/"), /DESTINATION/);
  const fixed = environmentConnection({ SFTP_HOST: settings.host, SFTP_PORT: String(settings.port),
    SFTP_USERNAME: input.username, SFTP_PASSWORD: input.secret, SFTP_HOST_FINGERPRINT: "SHA256:" + pin,
    SFTP_DIRECTORY: "/public/uploads", SFTP_MANAGER_ROOT: "/public", SFTP_ED25519_ONLY: "1" });
  assert.deepEqual(await fixed.list("/"), result);
});
