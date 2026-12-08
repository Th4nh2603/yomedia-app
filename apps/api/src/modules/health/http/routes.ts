import type express from "express";
import type { HealthService } from "../application/service.js";
/** Chuyển kết quả health service thành phản hồi HTTP, không thêm nghiệp vụ vào route. */
export const registerHealthRoutes = (app: express.Express, health: HealthService) => {
  app.get("/health", (_request, response) => response.json(health.check()));
};
