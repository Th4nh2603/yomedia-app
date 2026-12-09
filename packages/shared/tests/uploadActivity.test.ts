import { describe, expect, it } from "vitest";
import { UploadActivitySchema } from "../src/index.js";

describe("UploadActivitySchema", () => {
  const event = { action: "add", status: "accepted", fileCount: 1, fileTypes: ["image"] };

  it("accepts file activity metadata", () => {
    expect(UploadActivitySchema.safeParse(event).success).toBe(true);
  });

  it.each([{ ownerId: "another-user" }, { filename: "private.png" }, { content: "file content" }])(
    "rejects fields outside the metadata contract (%o)",
    extra => expect(UploadActivitySchema.safeParse({ ...event, ...extra }).success).toBe(false),
  );

  it("rejects a status that does not belong to the action", () => {
    expect(UploadActivitySchema.safeParse({ ...event, status: "requested" }).success).toBe(false);
  });
});
