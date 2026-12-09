import type { PrismaClient } from "@prisma/client";
import { UploadActivitySchema, type UploadActivity, type UploadActivityRow } from "@yomedia-app/shared";
import type { UploadActivityRepository } from "../application/repository.js";

export function createUploadActivityRepository(db: PrismaClient): UploadActivityRepository {
  return {
    async record(ownerId: string, event: UploadActivity) {
      await db.uploadActivity.create({ data: { ownerId, event } });
    },
    async list(ownerId: string): Promise<UploadActivityRow[]> {
      const rows = await db.uploadActivity.findMany({
        where: { ownerId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
        select: { id: true, event: true, createdAt: true },
      });
      return rows.map(row => ({
        ...UploadActivitySchema.parse(row.event),
        id: row.id,
        createdAt: row.createdAt.toISOString(),
      }));
    },
  };
}
