import { clerkClient, getAuth } from "@clerk/express";
import { UploadActivitySchema } from "@yomedia-app/shared";
import type { Express, Request, Response } from "express";
import type { UploadActivityRepository } from "../application/repository.js";

function signedInUser(request: Request, response: Response) {
  const { isAuthenticated, userId } = getAuth(request);
  if (isAuthenticated && userId && request.get("authorization")?.startsWith("Bearer ")) return userId;
  response.status(401).json({ error: "Sign in to access upload activity" });
}

export function registerUploadActivityRoutes(
  app: Express,
  activity: UploadActivityRepository,
  isAdmin: (userId: string) => Promise<boolean>,
) {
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

  app.get("/api/admin/upload-activity", async (request, response) => {
    response.set("Cache-Control", "private, no-store");
    const adminId = signedInUser(request, response);
    if (!adminId) return;
    if (!await isAdmin(adminId)) {
      response.status(403).json({ error: "Admin access required" });
      return;
    }
    const { ownerId, page = "1" } = request.query;
    if ((ownerId !== undefined && (typeof ownerId !== "string" || !/^user_[a-zA-Z0-9]{1,128}$/.test(ownerId))) ||
      typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page)) {
      response.status(400).json({ error: "Invalid activity filter" });
      return;
    }
    const pageSize = 50;
    const events = await activity.listForAdmin(ownerId, (Number(page) - 1) * pageSize);
    const rows = events.slice(0, pageSize);
    const userIds = [...new Set(rows.flatMap(row => row.ownerId ? [row.ownerId] : []))];
    const labels = new Map<string, string>();
    if (userIds.length) {
      try {
        const { data } = await clerkClient.users.getUserList({ userId: userIds, limit: userIds.length });
        for (const user of data) {
          labels.set(user.id, user.primaryEmailAddress?.emailAddress || user.username || user.fullName || user.id);
        }
      } catch {
        console.warn("Unable to resolve upload activity account labels");
      }
    }
    console.info("Admin upload activity read", { adminId, ownerId: ownerId ?? null, page: Number(page) });
    response.json({
      rows: rows.map(row => ({ ...row, ownerLabel: row.ownerId ? labels.get(row.ownerId) ?? row.ownerId : null })),
      hasNext: events.length > pageSize && Number(page) < 999999,
    });
  });

  app.get("/api/session/role", async (request, response) => {
    response.set("Cache-Control", "private, no-store");
    const userId = signedInUser(request, response);
    if (!userId) return;
    response.json({ role: await isAdmin(userId) ? "admin" : "user" });
  });
}
