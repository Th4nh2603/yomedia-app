import type { PrismaClient } from "@prisma/client";

export function userRoles(db: Pick<PrismaClient, "user">) {
  return {
    async isAdmin(clerkUserId: string) {
      const user = await db.user.findUnique({
        where: { clerkUserId }, select: { role: true, status: true }
      });
      return user?.role === "ADMIN" && user.status === "ACTIVE";
    },
    async list() {
      return db.user.findMany({
        where: { role: "ADMIN", clerkUserId: { not: null } },
        orderBy: { clerkUserId: "asc" }, select: { clerkUserId: true }
      });
    },
    async grant(clerkUserId: string) {
      const result = await db.user.updateMany({
        where: { clerkUserId, status: "ACTIVE" }, data: { role: "ADMIN" }
      });
      if (result.count !== 1) throw new Error("Active Clerk profile required");
    },
    async revoke(clerkUserId: string) {
      await db.user.updateMany({ where: { clerkUserId, role: "ADMIN" }, data: { role: "USER" } });
    }
  };
}
