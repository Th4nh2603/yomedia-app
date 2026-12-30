import { createBanners } from "./modules/banners/application/service.js";
import { createDemoSource } from "./modules/banners/infrastructure/demoSource.js";
import { bannerRepository } from "./modules/banners/infrastructure/repository.js";
import { bannerStorage } from "./modules/banners/infrastructure/storage.js";
import { userRoles } from "./modules/users/infrastructure/roles.js";
import { clerkClient } from "@clerk/express";
import { createUserSync } from "./modules/users/application/sync.js";
import { profiles } from "./modules/users/infrastructure/repository.js";
import { createSftpService } from "./modules/sftp/application/service.js";
import { environmentConnection, sftpClient } from "./modules/sftp/infrastructure/client.js";
import { sftpRepository } from "./modules/sftp/infrastructure/repository.js";
import { readConfig } from "./config/env.js";
import { createDatabase } from "./db/index.js";
import { createHealthService } from "./modules/health/index.js";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { createUploadService, ScanRejected } from "./modules/uploads/application/service.js";
import { createUploadRepository } from "./modules/uploads/infrastructure/repository.js";
import { createUploadActivityRepository } from "./modules/upload-activity/infrastructure/repository.js";
import { withUploadLock } from "./modules/uploads/infrastructure/lock.js";
import { scan } from "./modules/uploads/infrastructure/scanner.js";
import { removeStored, retrieve, store, writeKeyVersion } from "./modules/uploads/infrastructure/storage.js";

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
  const { isAdmin } = userRoles(database.db);
  const demoSource = createDemoSource(process.env.SFTP_PUBLIC_BASES);
  const sftp = createSftpService(sftpRepository(database.db), sftpClient, randomUUID, environmentConnection(process.env), demoSource);
  const users = createUserSync(profiles(database.db), id => clerkClient.users.getUser(id));
  const activeUser = async (clerkUserId: string) => Boolean(await database.db.user.findFirst({
    where: { clerkUserId, status: "ACTIVE" }, select: { id: true }
  }));
  const banners = createBanners({
    demoSource,
    repo: bannerRepository(database.db), storage: bannerStorage(), uuid: randomUUID, lock: withUploadLock,
    server: sftp.get, upload: sftp.upload,
    async scan(bytes) {
      try { await scan(bytes); return true; }
      catch (error) { if (error instanceof ScanRejected) return false; throw error; }
    }
  });
  let timer: NodeJS.Timeout | undefined;
  const cleanup = () => void banners.cleanup().catch(() => console.warn("Banner cleanup unavailable"));
  return { config, health: createHealthService(), uploads, uploadActivity, isAdmin, sftp, users, activeUser, banners,
    async bootstrap() {
      cleanup();
      timer = setInterval(cleanup, 60000);
      timer.unref();
    },
    closeDatabase() { clearInterval(timer); return database.closeDatabase(); }
  };
};
export type Dependencies = ReturnType<typeof createDependencies>;
