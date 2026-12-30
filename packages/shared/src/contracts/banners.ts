import { z } from "zod";
import { Directory } from "./sftp.js";

export const bannerFileLimit = 8;
export const bannerNames = z.array(z.string().max(255).regex(/^[^./\\\p{Cc}][^/\\\p{Cc}]*\.(html|js|mp4|webm|mov)$/iu))
  .min(1).max(bannerFileLimit).refine(names => {
    const count = (suffix: string) => names.filter(name => name.toLowerCase().endsWith(suffix)).length;
    return new Set(names.map(name => name.toLowerCase())).size === names.length &&
      count(".html") === 1 && count(".js") === 1;
  });

export const bannerDestination = z.strictObject({
  server: z.string().max(64), directory: Directory,
  overwrite: z.array(z.string().max(255)).max(bannerFileLimit).default([]),
});
export type BannerTarget = z.infer<typeof bannerDestination>;
export type BannerFile = { name: string; size: number; published?: boolean };
export type BannerReview = {
  ownerLabel?: string;
  id: string; ownerId: string; createdAt: string; updatedAt: string;
  status: "pending" | "partial" | "published" | "rejected";
  files: BannerFile[];
  destination?: { server: string; directory: string; label: string };
  admin?: string; reason?: string; error?: string;
  history: { at: string; admin: string; action: string; detail?: string }[];
};
export type BannerList = { rows: BannerReview[]; pending: number; next?: string };
export type DemoBanner = {
  id: string;
  source: string;
  html: string;
  videos: string[];
  publishedAt: string;
};
