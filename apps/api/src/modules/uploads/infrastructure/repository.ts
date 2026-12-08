import type { PrismaClient } from "@prisma/client";
import type { UploadRepository } from "../application/service.js";

export function createUploadRepository(db: PrismaClient): UploadRepository {
  return {
    async hasAccess(userId) {
      return Boolean(await db.uploadAccess.findUnique({ where: { userId } }));
    },
    list(ownerId, after) {
      return db.storedUpload.findMany({
        where: { ownerId, status: { in: ["ready", "deleting"] }, ...(after === undefined ? {} : { id: { gt: after } }) },
        orderBy: { id: "asc" }, take: 26,
        select: { id: true, name: true, bytes: true, createdAt: true, status: true }
      });
    },
    findDownload(ownerId, id) {
      return db.storedUpload.findFirst({ where: { id, ownerId, status: "ready" } });
    },
    findDelete(ownerId, id) {
      return db.storedUpload.findFirst({ where: { id, ownerId, status: { in: ["ready", "deleting", "deleted"] } } });
    },
    async createPending(file) {
      await db.storedUpload.create({ data: file });
    },
    async publish(id) {
      const result = await db.storedUpload.updateMany({ where: { id, status: "pending" }, data: { status: "ready" } });
      return result.count === 1;
    },
    async startDeletion(ownerId, id) {
      await db.storedUpload.updateMany({ where: { id, ownerId, status: "ready" }, data: { status: "deleting" } });
    },
    async finishDeletion(ownerId, id) {
      await db.storedUpload.updateMany({ where: { id, ownerId, status: "deleting" }, data: { status: "deleted" } });
    }
  };
}
