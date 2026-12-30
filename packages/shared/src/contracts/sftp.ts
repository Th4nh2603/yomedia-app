import { z } from "zod";

export const Directory = z.string().max(2048).refine(value =>
  value === "/" || (value.startsWith("/") && value.slice(1).split("/").every(part =>
    part.length > 0 && part.length <= 255 && part !== "." && part !== ".." && !/[\\\p{Cc}]/u.test(part)
  ))
);
export const SftpSourcePath = Directory.refine(path => /\.(js|html)$/i.test(path));
export const sourceByteLimit = 1024 * 1024;
export const sftpUploadLimit = 25 * 1024 * 1024;
export const sftpActions = ["CREATE", "UPDATE", "DELETE", "TEST", "LIST", "READ_FILE", "UPDATE_FILE", "UPLOAD_FILE", "DELETE_FILE"] as const;
export const SftpActivityQuery = z.strictObject({
  cursor: z.string().uuid().optional(),
  userId: z.string().regex(/^user_[a-zA-Z0-9]{1,128}$/).optional(),
  action: z.enum(sftpActions).optional(),
});
export type SftpActivityFilter = z.infer<typeof SftpActivityQuery>;
export type SftpActivityPage = {
  rows: {
    id: string; createdAt: string; userId: string; userLabel: string; connection: string;
    action: string; path: string | null; success: boolean;
  }[];
  next?: string;
};
export const SftpSource = z.strictObject({
  content: z.string().max(sourceByteLimit).refine(text => !text.includes("\0") &&
    new TextEncoder().encode(text).length <= sourceByteLimit),
  version: z.string().regex(/^[a-f0-9]{64}$/)
});
export type SftpSource = z.infer<typeof SftpSource>;
export const SftpConfig = z.strictObject({
  name: z.string().trim().min(1).max(100),
  host: z.string().trim().toLowerCase().max(253).regex(/^[a-z0-9][a-z0-9.-]*$/),
  port: z.number().int().min(1).max(65535),
  username: z.string().trim().min(1).max(128),
  authType: z.enum(["PASSWORD", "PRIVATE_KEY"]),
  hostFingerprint: z.string().regex(/^SHA256:[A-Za-z0-9+/]{43}$/),
  rootDirectory: Directory,
  isEnabled: z.boolean(),
});
export const SftpInput = SftpConfig.extend({ secret: z.string().min(1).max(32768) });
export type SftpSettings = z.infer<typeof SftpConfig>;
export type SftpServer = SftpSettings & {
  id: string;
  source: "env" | "database";
  lastTestAt: string | null;
  lastTestSuccess: boolean | null;
};
export type SftpListing = {
  publicSource?: string;
  path: string;
  items: Array<{
    name: string;
    type: "directory" | "file" | "link";
    size: number | null;
    modifiedAt: string;
    permissions: string;
  }>;
};
