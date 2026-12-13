import { readConfig } from "./config/env.js";
import { createDatabase } from "./db/index.js";
import { createHealthService } from "./modules/health/index.js";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { createUploadService } from "./modules/uploads/application/service.js";
import { createUploadRepository } from "./modules/uploads/infrastructure/repository.js";
import { createUploadActivityRepository } from "./modules/upload-activity/infrastructure/repository.js";
import { withUploadLock } from "./modules/uploads/infrastructure/lock.js";
import { scan } from "./modules/uploads/infrastructure/scanner.js";
import { removeStored, retrieve, store, writeKeyVersion } from "./modules/uploads/infrastructure/storage.js";
import { createMailService } from "./modules/mail/infrastructure/service.js";
import { createMailCleanup } from "./modules/mail/infrastructure/cleanup.js";

/**
 * Composition root: khởi tạo các adapter cụ thể và inject vào service.
 * Bên gọi giữ trách nhiệm bootstrap và đóng database qua các hàm trả về.
 */
export const createDependencies = () => {
  const config = readConfig();
  const database = createDatabase();
  const uploads = createUploadService({
    repository: createUploadRepository(database.db), randomUUID, extname, withUploadLock, removeStored, retrieve, scan, store, writeKeyVersion
  });

  const uploadActivity = createUploadActivityRepository(database.db);
  const mail = config.mail ? createMailService(database.db, config.mail, config.webOrigin) : undefined;
  const mailCleanup = mail ? createMailCleanup(mail.cleanupExpiredTransactions) : undefined;
  const isAdmin = async (userId: string) =>
    (await database.db.userRole.findUnique({ where: { userId } }))?.role === "ADMIN";
  return { config, health: createHealthService(), closeDatabase: async () => { mailCleanup?.stop(); await database.closeDatabase(); }, uploads, uploadActivity, isAdmin, mail, bootstrap: async () => { await mailCleanup?.start(); } };
};
export type Dependencies = ReturnType<typeof createDependencies>;
