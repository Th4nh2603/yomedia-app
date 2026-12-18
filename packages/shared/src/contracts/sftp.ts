import { z } from "zod";

export const Directory = z.string().max(2048).refine(value =>
  value === "/" || (value.startsWith("/") && value.slice(1).split("/").every(part =>
    part.length > 0 && part.length <= 255 && part !== "." && part !== ".." && !/[\\\p{Cc}]/u.test(part)
  ))
);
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
  path: string;
  items: Array<{
    name: string;
    type: "directory" | "file" | "link";
    size: number | null;
    modifiedAt: string;
    permissions: string;
  }>;
};
