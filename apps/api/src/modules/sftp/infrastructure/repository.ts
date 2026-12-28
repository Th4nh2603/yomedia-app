import type { PrismaClient } from "@prisma/client";
import type { Repository } from "../application/service.js";

export function sftpRepository(db: PrismaClient): Repository {
  const connections = db.sftpConnection;
  return {
    async activity({ cursor, userId, action }) {
      const logs = await db.sftpActivityLog.findMany({
        where: { userId, action },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        take: 31,
      });
      const [users, servers] = await Promise.all([
        db.user.findMany({
          where: { clerkUserId: { in: logs.map(log => log.userId) } },
          select: { clerkUserId: true, fullName: true, username: true },
        }),
        connections.findMany({
          where: { id: { in: logs.flatMap(log => log.connectionId ? [log.connectionId] : []) } },
          select: { id: true, name: true },
        }),
      ]);
      const names = new Map(users.map(user => [user.clerkUserId, user.fullName?.trim() || user.username]));
      const labels = new Map(servers.map(server => [server.id, server.name]));
      labels.set("env", "YoMedia Default");
      const rows = logs.slice(0, 30).map(({ id, createdAt, userId, connectionId, action, path, success }) => ({
        id, createdAt: createdAt.toISOString(), userId, userLabel: names.get(userId) || userId,
        connection: connectionId ? labels.get(connectionId) ?? connectionId : "—", action, path, success,
      }));
      return { rows, next: logs.length > rows.length ? rows.at(-1)?.id : undefined };
    },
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
