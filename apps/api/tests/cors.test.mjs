import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { buildApp } from "../dist/app.js";
import { readConfig } from "../dist/config/env.js";
import { createApiServer } from "../dist/config/api-server.js";

test("partial internal HTTPS configuration never falls back to HTTP", () => {
  const app = () => {};
  assert.equal(createApiServer(app, {}).protocol, "http");
  for (const env of [{ API_TLS_CERT: "cert" }, { API_TLS_KEY: "key" }, { API_ALLOWED_IPV4: "10.0.0.0/8" }]) {
    assert.throws(() => createApiServer(app, env), /API_TLS_CERT/);
  }
  const tls = { API_TLS_CERT: "missing.crt", API_TLS_KEY: "missing.key" };
  assert.throws(() => createApiServer(app, tls), /ENOENT/);
  assert.throws(() => createApiServer(app, { ...tls, API_ALLOWED_IPV4: "0.0.0.0/0" }), /CIDR/);
});

test("LAN HTTP requires explicit restricted test settings and checks the socket address", async t => {
  const app = (_, res) => res.end("ok");
  const env = { API_LAN_HTTP: "true", API_ALLOWED_IPV4: "127.0.0.0/8" };
  for (const override of [{ API_ALLOWED_IPV4: "" }, { API_TLS_KEY: "key" }, { NODE_ENV: "production" }]) {
    assert.throws(() => createApiServer(app, { ...env, ...override }), /API_LAN_HTTP/);
  }
  for (const [cidr, status] of [["127.0.0.0/8", 200], ["10.0.0.0/8", 403]]) {
    const { server } = createApiServer(app, { ...env, API_ALLOWED_IPV4: cidr });
    t.after(() => server.close());
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const res = await fetch("http://127.0.0.1:" + server.address().port, {
      headers: { "X-Forwarded-For": "10.0.0.1" }
    });
    assert.equal(res.status, status);
  }
});

test("session preflight allows only configured web origins", async t => {
  process.env.DATABASE_URL = "postgresql://localhost/test";
  process.env.WEB_ORIGIN = "http://localhost:5173, https://web.example.test/";
  const config = readConfig();
  const server = buildApp({ config }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const endpoint = "http://127.0.0.1:" + server.address().port + "/api/session/role";
  for (const origin of ["http://localhost:5173", "https://web.example.test", "http://localhost:5174"]) {
    const res = await fetch(endpoint, {
      method: "OPTIONS",
      headers: { origin, "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization" }
    });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get("access-control-allow-origin"), origin.endsWith(":5174") ? null : origin);
    assert.match(res.headers.get("vary"), /Origin/);
  }
  process.env.WEB_ORIGIN = "*";
  assert.throws(readConfig, /WEB_ORIGIN/);
});
