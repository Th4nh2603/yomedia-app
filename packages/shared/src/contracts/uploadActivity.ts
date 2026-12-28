import { z } from "zod";

const fileTypes = z.array(z.enum(["image", "javascript", "html", "video", "other"])).min(1).max(5);
const batch = z.object({
  fileTypes,
  fileCount: z.number().int().min(1).max(100000),
});

export const UploadActivitySchema = z.discriminatedUnion("action", [
  batch.extend({
    action: z.literal("add"),
    status: z.enum(["accepted", "rejected"]),
    reason: z.enum(["empty", "too_large", "unsupported", "invalid"]).optional(),
  }).strict(),
  batch.extend({
    action: z.literal("process"),
    status: z.enum(["started", "success", "partial", "failed", "cancelled"]),
    durationMs: z.number().int().min(0).max(2147483647).optional(),
  }).strict(),
  batch.extend({
    action: z.literal("download"),
    status: z.literal("requested"),
    output: z.enum(["javascript", "zip", "files", "html", "base64", "video"]),
  }).strict(),
]);

export type UploadActivity = z.infer<typeof UploadActivitySchema>;
export type UploadActivityRow = UploadActivity & {
  id: string;
  createdAt: string;
  ownerId: string;
  ipAddress: string | null;
};
