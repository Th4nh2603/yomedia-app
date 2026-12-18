import type { PrismaClient } from "@prisma/client";
import type { Profiles } from "../application/sync.js";

export function profiles(db: PrismaClient): Profiles {
  return {
    async save(data) {
      const { clerkUserId, lastLoginAt, ...fields } = data;
      await db.$transaction(async tx => {
        // A deleted identity remains a tombstone even if older deliveries arrive later.
        await tx.user.createMany({ data: [data], skipDuplicates: true });
        await tx.user.updateMany({
          where: { clerkUserId, status: { not: "DELETED" },
            OR: [{ clerkUpdatedAt: null }, { clerkUpdatedAt: { lte: fields.clerkUpdatedAt } }] },
          data: fields
        });
        if (lastLoginAt) await tx.user.updateMany({
          where: { clerkUserId, status: { not: "DELETED" },
            OR: [{ lastLoginAt: null }, { lastLoginAt: { lt: lastLoginAt } }] },
          data: { lastLoginAt }
        });
      });
    },
    async remove(clerkUserId) {
      await db.user.upsert({
        where: { clerkUserId },
        create: { clerkUserId, status: "DELETED" },
        update: { status: "DELETED", email: null, fullName: null, avatarUrl: null, lastLoginAt: null }
      });
    }
  };
}
