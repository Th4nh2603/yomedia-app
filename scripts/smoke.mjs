import assert from "node:assert/strict";

const webOrigin = process.env.SMOKE_WEB_ORIGIN ?? "http://localhost:5173";
const apiOrigin = process.env.SMOKE_API_ORIGIN ?? "http://localhost:3001";

async function check(origin, route, expectedStatus) {
  const response = await fetch(new URL(route, origin), {
    headers: { Accept: origin === webOrigin && !route.startsWith("/api/") && route !== "/health" ? "text/html" : "application/json" },
    signal: AbortSignal.timeout(10_000)
  });
  assert.equal(response.status, expectedStatus, route);
  return response;
}

for (const route of ["/", "/uploads", "/sign-in/smoke", "/not-a-page"]) {
  const response = await check(webOrigin, route, 200);
  assert.match(await response.text(), /id="root"/, route);
}
await check(apiOrigin, "/health", 200);
await check(apiOrigin, "/api/files", 401);
await check(apiOrigin, "/api/unknown", 404);
console.log("Smoke passed: SPA fallback, API health, upload session guard and API 404.");
