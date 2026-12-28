import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { buildApp } from "../dist/app.js";
import { readConfig } from "../dist/config/env.js";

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
