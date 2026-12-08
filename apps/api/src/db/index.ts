import { PrismaClient } from "@prisma/client";
/** Tạo client cho một bộ dependency; closeDatabase ngắt kết nối, không chạy migration. */
export const createDatabase = () => {
  const db = new PrismaClient();
  return { db, closeDatabase: () => db.$disconnect() };
};
