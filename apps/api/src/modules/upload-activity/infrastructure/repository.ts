import type { PrismaClient } from "@prisma/client";
import { UploadActivitySchema, type UploadActivity, type UploadActivityRow } from "@yomedia-app/shared";
import type { UploadActivityRepository } from "../application/repository.js";

export function createUploadActivityRepository(db: PrismaClient): UploadActivityRepository {
  async function listRows(ownerId: string | undefined, take: number, skip = 0): Promise<UploadActivityRow[]> {
    const rows = await db.uploadActivity.findMany({
      where: ownerId === undefined ? {} : { ownerId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      skip,
      select: { id: true, ownerId: true, ipAddress: true, event: true, createdAt: true },
    });
    return rows.map(row => ({
      ...UploadActivitySchema.parse(row.event),
      id: row.id,
      ownerId: row.ownerId,
      ipAddress: row.ipAddress,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  return {
    async record(ownerId: string, event: UploadActivity, ipAddress: string | null) {
      await db.uploadActivity.create({ data: { ownerId, event, ipAddress } });
    },
    list(ownerId) {
      return listRows(ownerId, 100);
    },
    listForAdmin(ownerId, offset) {
      return listRows(ownerId, 51, offset);
    },
  };
}
