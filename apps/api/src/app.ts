import { registerBanners } from "./modules/banners/http/routes.js";
import { clerkMiddleware } from "@clerk/express";
import { registerSessionSync, registerUserWebhook } from "./modules/users/http/routes.js";
import { registerSftpRoutes } from "./modules/sftp/http/routes.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createDependencies } from "./composition.js";
import { registerHealthRoutes } from "./modules/health/http/routes.js";
import { registerAuthRoutes } from "./modules/auth/http/routes.js";
import { registerUploadRoutes } from "./modules/uploads/http/routes.js";
import { registerUploadActivityRoutes } from "./modules/upload-activity/http/routes.js";
/** Tạo app và đăng ký middleware/routes; không mở cổng cho đến khi entrypoint gọi listen. */
export const buildApp = (dependencies = createDependencies()) => {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: dependencies.config.webOrigins, credentials: true }));
  registerUserWebhook(app, dependencies.users);
  app.use(express.json());
  registerHealthRoutes(app, dependencies.health);
  app.use(clerkMiddleware());
  registerSessionSync(app, dependencies.users);
  registerAuthRoutes(app);
  registerSftpRoutes(app, dependencies.sftp, dependencies.isAdmin);
  registerBanners(app, dependencies.banners, dependencies.isAdmin, dependencies.activeUser);
  registerUploadRoutes(app, dependencies.uploads);
  registerUploadActivityRoutes(app, dependencies.uploadActivity, dependencies.isAdmin);
  app.use((_error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    console.error("Request failed");
    response.status(500).json({ error: "Unable to complete request" });
  });
  return app;
};
