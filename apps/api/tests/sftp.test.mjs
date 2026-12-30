import assert from "node:assert/strict";
import { test } from "node:test";
import { once } from "node:events";
import { Readable } from "node:stream";
import { accessSource } from "../dist/modules/sftp/infrastructure/source.js";
import { randomUUID, randomBytes } from "node:crypto";
import express from "express";
import { registerSftpRoutes } from "../dist/modules/sftp/http/routes.js";
import { createSftpService } from "../dist/modules/sftp/application/service.js";
import { deleteFile as removeRemoteFile, environmentConnection, resolveDirectory, sftpClient, uploadFile } from "../dist/modules/sftp/infrastructure/client.js";

const input = {
  name: "Test", host: "storage.test", port: 22, username: "reader", authType: "PASSWORD",
  secret: randomUUID(), hostFingerprint: "SHA256:" + "a".repeat(43), isEnabled: true, rootDirectory: "/public"
};
process.env.SFTP_MANAGER_ALLOWED_HOSTS = input.host;
process.env.SFTP_MANAGER_ALLOWED_PORTS = "22,2222";
process.env.SFTP_MANAGER_KEY_VERSION = "1";
process.env.SFTP_MANAGER_KEY_V1_HEX = randomBytes(32).toString("hex");

test("SFTP uploads and file deletions require admin and stay inside the root", async t => {
  const files = new Map();
  const events = [];
  const rename = async (from, to) => {
    files.set(to, files.get(from));
    files.delete(from);
  };
  const client = {
    exists: async path => ["/public", "/public/demo"].includes(path) ? "d" :
      path === "/public/link" ? "l" : files.has(path) ? "-" : false,
    realPath: async path => path,
    stat: async path => ({ mode: 0o100644, size: files.get(path).length }),
    put: async (bytes, path) => files.set(path, bytes),
    chmod: async (_, mode) => assert.equal(mode, 0o644),
    delete: async path => files.delete(path),
    rename: async (from, to) => { assert.ok(!files.has(to)); await rename(from, to); },
    posixRename: rename
  };
  const upload = (...args) => uploadFile(client, "/public", ...args);
  const deleteFile = path => removeRemoteFile(client, "/public", path);
  const id = randomUUID();
  const service = createSftpService({
    record: async event => events.push(event),
    find: async () => ({ ...input, id })
  }, { check() {}, open: () => input.secret, upload: (_, __, ...args) => upload(...args), deleteFile: (_, __, path) => deleteFile(path) }, randomUUID, { upload, deleteFile });
  const app = express();
  registerSftpRoutes(app, service, async user => user === "admin", req => req.get("x-user") ?? null);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const send = (user, path, body, overwrite = false, connection = "env") =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/admin/sftp/connections/" + connection +
      "/upload?path=" + encodeURIComponent(path) + (overwrite ? "&overwrite=1" : ""), {
      method: "POST", headers: { "Content-Type": "application/octet-stream", ...(user && { "x-user": user }) }, body
    });
  const path = "/demo/banner.png";
  const bytes = Buffer.from([0, 255, 1]);
  assert.equal((await send(null, path, bytes)).status, 401);
  assert.equal((await send("user", path, bytes, true)).status, 403);
  assert.equal((await send("admin", "/../file", bytes)).status, 400);
  assert.equal((await send("admin", path, "")).status, 400);
  assert.equal((await send("admin", path, Buffer.alloc(25 * 1024 * 1024 + 1))).status, 413);
  assert.equal((await send("admin", "/link/file", bytes)).status, 403);
  assert.equal((await send("admin", "/link", bytes, true)).status, 403);
  assert.equal(files.size, 0);
  assert.equal((await send("admin", path, bytes)).status, 201);
  assert.equal((await send("admin", path, "replacement")).status, 409);
  assert.deepEqual(files.get("/public" + path), bytes);
  assert.equal((await send("admin", path, "replacement", true, id)).status, 201);
  assert.equal(files.get("/public" + path).toString(), "replacement");
  client.rename = async () => { throw Error("write denied"); };
  assert.equal((await send("admin", "/demo/other", bytes)).status, 502);
  assert.equal(files.size, 1);
  const remove = (user, target, connection = "env") =>
    fetch("http://127.0.0.1:" + server.address().port + "/api/admin/sftp/connections/" + connection +
      "/file?path=" + encodeURIComponent(target), { method: "DELETE", headers: { "x-user": user } });
  assert.equal((await remove("user", path)).status, 403);
  for (const target of ["/", "/../file"]) assert.equal((await remove("admin", target)).status, 400);
  for (const target of ["/demo", "/link", "/link/file"]) assert.equal((await remove("admin", target)).status, 403);
  assert.equal(files.size, 1);
  assert.equal((await remove("admin", path, id)).status, 200);
  assert.equal(files.size, 0);
  assert.equal((await remove("admin", path)).status, 404);
  files.set("/public" + path, bytes);
  assert.equal((await remove("admin", path)).status, 200);
  assert.equal(files.size, 0);
  assert.equal(events.filter(e => e.action === "DELETE_FILE" && e.success && e.path === path).length, 2);
  assert.ok(events.some(e => e.action === "DELETE_FILE" && !e.success));
  assert.equal(events.filter(e => e.action === "UPLOAD_FILE" && e.success).length, 2);
  assert.ok(!JSON.stringify(events).includes("replacement"));
  await assert.rejects(service.upload("admin", "env", path, Buffer.alloc(25 * 1024 * 1024 + 1), true), /UPLOAD_SIZE/);
});

test("admin can read and replace existing source through HTTP without exposing content in audit records", async t => {
  const files = new Map([["/public/demo.html", Buffer.from("<script>demo()</script>")],
    ["/public/app.js", Buffer.from("let x = 1;")]]);
  const logs = [];
  let fail = false;
  const client = {
    exists: async path => path === "/public" ? "d" : files.has(path) ? "-" : "l",
    realPath: async path => path,
    stat: async path => ({ mode: 0o100644, size: files.get(path).length }),
    createReadStream: path => Readable.from([files.get(path)]),
    put: async (bytes, path) => { files.set(path, bytes); },
    chmod: async (_, mode) => assert.equal(mode, 0o644),
    delete: async path => files.delete(path),
    posixRename: async (from, to) => {
      if (fail) throw Error("unsupported");
      files.set(to, files.get(from));
      files.delete(from);
    }
  };
  const service = createSftpService({ record: async event => logs.push(event) }, sftpClient, randomUUID, {
    source: (path, update) => accessSource(client, input, path, resolveDirectory, update)
  });
  const app = express();
  app.use(express.json());
  let admin = false;
  registerSftpRoutes(app, service, async () => admin, () => "user_admin");
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const call = (path, change) => fetch("http://127.0.0.1:" + server.address().port +
    "/api/admin/sftp/connections/env/source?path=" + encodeURIComponent(path), {
    method: change ? "PUT" : "GET", headers: { "Content-Type": "application/vnd.sftp-source+json" },
    body: JSON.stringify(change)
  });
  assert.equal((await call("/demo.html")).status, 403);
  assert.equal((await call("/demo.html", {})).status, 403);
  admin = true;
  for (const path of ["/../app.js", "/file.txt", "/app.js.bak"]) assert.equal((await call(path)).status, 400);
  assert.equal((await call("/link.js")).status, 403);
  assert.equal((await call("/demo.html", {})).status, 400);
  const original = await (await call("/demo.html")).json();
  assert.equal(original.content, "<script>demo()</script>");
  const edit = { version: original.version, content: "<p>Updated</p>" };
  const saved = await call("/demo.html", edit);
  assert.equal(saved.status, 200);
  assert.equal(files.get("/public/demo.html").toString(), edit.content);
  assert.equal((await call("/demo.html", edit)).status, 409);
  const js = await (await call("/app.js")).json();
  const updated = { version: js.version, content: "x".repeat(120000) };
  fail = true;
  assert.equal((await call("/app.js", updated)).status, 502);
  assert.equal(files.size, 2);
  assert.equal(files.get("/public/app.js").toString(), js.content);
  fail = false;
  assert.equal((await call("/app.js", updated)).status, 200);
  assert.equal(files.get("/public/app.js").length, updated.content.length);
  files.set("/public/app.js", Buffer.alloc(1024 * 1024 + 1));
  assert.equal((await call("/app.js")).status, 413);
  files.set("/public/app.js", Buffer.from([255]));
  assert.equal((await call("/app.js")).status, 415);
  assert.ok(logs.some(e => e.action === "UPDATE_FILE" && e.success));
  assert.equal(JSON.stringify(logs).includes(edit.content), false);
});

test("admin routes reject guests, users and revoked admins, hide secrets and confine listings", async t => {
  const app = express();
  app.use(express.json());
  let row, admin = false, calls = 0;
  const logs = [];
  const service = createSftpService({
    all: () => row ? [row] : [], find: id => row?.id === id ? row : null,
    save: (data, event) => { row = data; logs.push(event); },
    remove: () => { row = undefined; },
    record: event => logs.push(event),
    activity: async filter => ({ rows: logs.filter(log => log.action === filter.action && log.userId === filter.userId) })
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
  assert.equal((await fetch(url + "/activity")).status, 401);
  assert.equal((await call("/activity")).status, 403);
  assert.equal((await call("", "POST", input)).status, 403);
  admin = true;
  assert.equal((await call("/test", "POST", { ...input, host: "other.test" })).status, 403);
  assert.equal((await call("/activity?action=INVALID")).status, 400);
  assert.equal((await call("/activity?cursor=invalid")).status, 400);
  assert.equal((await call("/activity?action=LIST&userId=user_admin")).status, 200);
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
  }, (id, path) => "https://cdn.test/" + id + path);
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
  const listing = await service.browse("admin", "env", "/images", false);
  assert.equal(listing.path, "/images");
  assert.equal(listing.publicSource, "https://cdn.test/env/images");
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
        const source = Buffer.from("const value = 1;");
        const stat = (id, path) => stream.attrs(id, path === "/public/index.js"
          ? { ...attrs, mode: 0o100644, size: source.length } : attrs);
        stream.on("LSTAT", stat);
        stream.on("STAT", stat);
        stream.on("OPEN", (id, path) => path === "/public/index.js" ? stream.handle(id, Buffer.from("f")) : stream.status(id, 2));
        stream.on("READ", (id, _, offset, len) => offset >= source.length
          ? stream.status(id, 1) : stream.data(id, source.subarray(offset, offset + len)));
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
  assert.equal((await fixed.source("/index.js")).content, "const value = 1;");
});
