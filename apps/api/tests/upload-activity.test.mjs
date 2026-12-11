import assert from "node:assert/strict";
import { test } from "node:test";
import { registerUploadActivityRoutes } from "../src/modules/upload-activity/http/routes.ts";

function setup() {
  const routes = new Map();
  const reads = [];
  const admins = new Set(["user_Admin"]);
  registerUploadActivityRoutes({
    get: (path, handler) => routes.set(path, handler),
    post() {},
  }, {
    async list(ownerId) {
      reads.push([ownerId]);
      return [];
    },
    async listForAdmin(ownerId, offset) {
      reads.push([ownerId, offset]);
      return [];
    },
  }, async userId => admins.has(userId));

  async function request(path, userId, query = {}) {
    const auth = Object.assign(() => ({
      tokenType: "session_token",
      isAuthenticated: Boolean(userId),
      userId,
    }), { [Symbol.for("@clerk/express.auth")]: true });
    const response = {
      statusCode: 200,
      set() { return this; },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    await routes.get(path)({ auth, get: () => userId ? "Bearer fixture" : undefined, query }, response);
    return response;
  }
  return { admins, reads, request };
}

test("admin activity rejects anonymous, ordinary and revoked users before querying the repository", async () => {
  const { admins, reads, request } = setup();
  const path = "/api/admin/upload-activity";
  assert.equal((await request(path)).statusCode, 401);
  assert.equal((await request(path, "user_Regular")).statusCode, 403);
  admins.delete("user_Admin");
  assert.equal((await request(path, "user_Admin")).statusCode, 403);
  assert.deepEqual(reads, []);
});

test("admin can filter activity by owner with pagination and invalid filters are rejected", async () => {
  const { reads, request } = setup();
  const path = "/api/admin/upload-activity";
  assert.equal((await request(path, "user_Admin", { page: "0" })).statusCode, 400);
  assert.deepEqual(reads, []);
  const result = await request(path, "user_Admin", { ownerId: "user_Other", page: "2" });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, { rows: [], hasNext: false });
  assert.deepEqual(reads, [["user_Other", 50]]);
});

test("personal activity always uses the authenticated user ID", async () => {
  const { reads, request } = setup();
  const result = await request("/api/upload-activity", "user_Regular", { ownerId: "user_Other" });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(reads, [["user_Regular"]]);
});
