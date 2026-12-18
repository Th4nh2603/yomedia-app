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
import { createUploadService } from "./modules/uploads/application/service.js";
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
  const sftp = createSftpService(sftpRepository(database.db), sftpClient, randomUUID, environmentConnection(process.env));
  const users = createUserSync(profiles(database.db), id => clerkClient.users.getUser(id));
  return { config, health: createHealthService(), closeDatabase: database.closeDatabase, uploads, uploadActivity, isAdmin, sftp, users, bootstrap: async () => {} };
};
export type Dependencies = ReturnType<typeof createDependencies>;
