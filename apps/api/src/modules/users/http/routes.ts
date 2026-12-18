import express, { type Express } from "express";
import { verifyWebhook } from "@clerk/express/webhooks";
import { getAuth } from "@clerk/express";
import type { UserSync } from "../application/sync.js";

export function registerUserWebhook(app: Express, sync: UserSync) {
  app.post("/api/webhooks/clerk", express.raw({ type: "application/json", limit: "512kb" }), async (req, res) => {
    if (!process.env.CLERK_WEBHOOK_SIGNING_SECRET) return void res.sendStatus(503);
    let event;
    try {
      event = await verifyWebhook(req);
    } catch {
      return void res.sendStatus(400);
    }
    switch (event.type) {
      case "user.created":
      case "user.updated":
        await sync.refresh(event.data.id);
        break;
      case "session.created":
        await sync.refresh(event.data.user_id);
        break;
      case "user.deleted":
        if (!event.data.id) return void res.sendStatus(400);
        await sync.remove(event.data.id);
        break;
    }
    res.sendStatus(204);
  });
}

export function registerSessionSync(app: Express, sync: UserSync) {
  app.get(["/auth/me", "/api/session/role"], (req, _res, next) => {
    const auth = getAuth(req);
    if (auth.isAuthenticated && auth.userId && auth.sessionId) {
      void sync.onSession(auth.userId, auth.sessionId).catch(() => console.warn("Clerk profile sync failed"));
    }
    next();
  });
}
