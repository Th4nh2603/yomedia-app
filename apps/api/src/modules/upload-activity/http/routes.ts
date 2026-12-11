import { getAuth } from "@clerk/express";
import { UploadActivitySchema } from "@yomedia-app/shared";
import type { Express, Request, Response } from "express";
import type { UploadActivityRepository } from "../application/repository.js";

function signedInUser(request: Request, response: Response) {
  const { isAuthenticated, userId } = getAuth(request);
  if (isAuthenticated && userId && request.get("authorization")?.startsWith("Bearer ")) return userId;
  response.status(401).json({ error: "Sign in to access upload activity" });
}

export function registerUploadActivityRoutes(app: Express, activity: UploadActivityRepository) {
  app.post("/api/upload-activity", async (request, response) => {
    const ownerId = signedInUser(request, response);
    if (!ownerId) return;
    const event = UploadActivitySchema.safeParse(request.body);
    if (!event.success) {
      response.status(400).json({ error: "Invalid upload activity" });
      return;
    }
    await activity.record(ownerId, event.data, request.ip ?? null);
    response.status(201).json({ recorded: true });
  });

  app.get("/api/upload-activity", async (request, response) => {
    const ownerId = signedInUser(request, response);
    if (!ownerId) return;
    response.set("Cache-Control", "private, no-store").json(await activity.list(ownerId));
  });
}
