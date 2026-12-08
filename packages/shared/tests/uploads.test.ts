import { expect, it } from "vitest";
import { UploadResponseSchema } from "../src/index.js";

it("accepts the public upload response and strips extra fields", () => {
  expect(UploadResponseSchema.parse({ fileId: "file-1", storageKey: "private" })).toEqual({ fileId: "file-1" });
});

it.each([[{}], [{ fileId: "" }], [{ fileId: 1 }], [null]])("rejects malformed successful responses", (payload) => {
  expect(UploadResponseSchema.safeParse(payload).success).toBe(false);
});
