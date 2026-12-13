import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createDependencies } from "./composition.js";
import { registerHealthRoutes } from "./modules/health/http/routes.js";
import { registerAuthRoutes } from "./modules/auth/http/routes.js";
import { registerUploadRoutes } from "./modules/uploads/http/routes.js";
import { registerUploadActivityRoutes } from "./modules/upload-activity/http/routes.js";
import { registerMailRoutes } from "./modules/mail/http/routes.js";
/** Tạo app và đăng ký middleware/routes; không mở cổng cho đến khi entrypoint gọi listen. */
export const buildApp = (dependencies = createDependencies()) => {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: dependencies.config.webOrigin, credentials: true }));
  app.use(express.json());
  registerHealthRoutes(app, dependencies.health);
  registerAuthRoutes(app);
  registerUploadRoutes(app, dependencies.uploads);
  registerUploadActivityRoutes(app, dependencies.uploadActivity, dependencies.isAdmin);
  registerMailRoutes(app, dependencies.mail, dependencies.config.production);
  app.use((_error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    console.error("Request failed");
    response.status(500).json({ error: "Unable to complete request" });
  });
  return app;
};
