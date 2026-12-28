import type { PrismaClient, BannerBatch } from "@prisma/client";
import { reviewView, type Repository, type Row } from "../application/service.js";

const open = ["pending", "partial"];
const decode = (record: BannerBatch) => record.data as unknown as Row;
export function bannerRepository(db: PrismaClient): Repository {
  const batches = db.bannerBatch;
  return {
    pending: () => batches.count({ where: { status: { in: open } } }),
    async existing(ownerId, clientId) {
      const record = await batches.findUnique({ where: { ownerId_clientId: { ownerId, clientId } } });
      return record ? decode(record) : undefined;
    },
    async find(id) {
      const record = await batches.findUnique({ where: { id } });
      return record ? decode(record) : undefined;
    },
    async save(row) {
      const { id, ownerId, clientId, status, cleanup } = row;
      const fields = { status, cleanup, data: row };
      await batches.upsert({ where: { id }, create: { id, ownerId, clientId, ...fields }, update: fields });
    },
    count: ownerId => batches.count({ where: { ownerId, status: { in: open } } }),
    async list(ownerId, cursor, history) {
      const pending = { ownerId, status: { in: open } };
      const [records, count] = await Promise.all([
        batches.findMany({
          where: history ? { ownerId, status: { notIn: open } } : pending,
          orderBy: [history ? { updatedAt: "desc" } : { createdAt: "desc" }, { id: "desc" }],
          ...(cursor && { cursor: { id: cursor }, skip: 1 }), take: 31
        }),
        batches.count({ where: pending })
      ]);
      const profiles = ownerId ? [] : await db.user.findMany({
        where: { clerkUserId: { in: records.map(record => record.ownerId) } },
        select: { clerkUserId: true, fullName: true, username: true }
      });
      const labels = new Map(profiles.map(user => [user.clerkUserId, user.fullName?.trim() || user.username]));
      const rows = records.slice(0, 30).map(record => {
        const view = reviewView(decode(record));
        if (ownerId) {
          delete view.destination;
          delete view.admin;
          view.history = [];
        } else {
          view.ownerLabel = labels.get(view.ownerId) || undefined;
        }
        return view;
      });
      return { rows, pending: count, next: records.length > 30 ? rows[29].id : undefined };
    },
    async cleanup() {
      const rows = await batches.findMany({ where: { cleanup: true }, select: { id: true }, take: 100 });
      return rows.map(row => row.id);
    },
    async cleaned(id) {
      await batches.update({ where: { id }, data: { cleanup: false } });
    }
  };
}
