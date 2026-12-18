import type { PrismaClient } from "@prisma/client";
import type { Repository } from "../application/service.js";

export function sftpRepository(db: PrismaClient): Repository {
  const connections = db.sftpConnection;
  return {
    all: () => connections.findMany({ orderBy: { name: "asc" } }),
    find: id => connections.findUnique({ where: { id } }),
    async save(row, event) {
      const data = { ...row, encryptedSecret: Buffer.from(row.encryptedSecret), updatedBy: event.userId };
      await db.$transaction([
        event.action === "CREATE" ? connections.create({ data: { ...data, createdBy: event.userId } })
          : connections.update({ where: { id: row.id }, data }),
        db.sftpActivityLog.create({ data: event })
      ]);
    },
    async remove(id, event) {
      await db.$transaction([connections.delete({ where: { id } }), db.sftpActivityLog.create({ data: event })]);
    },
    async record(event, row) {
      await db.$transaction(async tx => {
        if (row) await tx.sftpConnection.updateMany({
          where: { id: row.id, encryptedSecret: Buffer.from(row.encryptedSecret) },
          data: { lastTestAt: new Date(), lastTestSuccess: event.success }
        });
        await tx.sftpActivityLog.create({ data: event });
      });
    }
  };
}
