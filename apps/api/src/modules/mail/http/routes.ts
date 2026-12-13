import type express from "express";
import { getAuth } from "@clerk/express";
import type { MailService } from "../application/service.js";
import { GraphError, MailError } from "../domain/errors.js";
import { createMailSendLimiter } from "../domain/send-limit.js";

function cookie(request: express.Request, name: string): string | undefined {
  const raw = request.headers.cookie ?? "";
  for (const part of raw.split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
  return undefined;
}

function identity(request: express.Request) {
  const auth = getAuth(request);
  if (!auth.isAuthenticated || !auth.userId || !auth.sessionId || !request.get("Authorization")?.startsWith("Bearer ")) throw new MailError(401, "unauthorized");
  return { userId: auth.userId, sessionId: auth.sessionId };
}

function string(value: unknown, max = 1000): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new MailError(400, "invalid_input");
  return value;
}

function addresses(value: unknown, required = false): string[] {
  if (value === undefined && !required) return [];
  if (!Array.isArray(value) || value.length > 25 || (required && value.length === 0)) throw new MailError(400, "invalid_recipients");
  return value.map(item => {
    if (typeof item !== "string" || item.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item)) throw new MailError(400, "invalid_recipients");
    return item;
  });
}

export function registerMailRoutes(app: express.Express, mail: MailService | undefined, production: boolean) {
  if (!mail) return;
  const cookieName = "yomedia_mail_oauth";
  const sendLimiter = createMailSendLimiter();
  const cookieOptions = { httpOnly: true, secure: production, sameSite: "lax" as const, path: "/api/mail", maxAge: 5 * 60_000 };
  const clearBinding = (response: express.Response) => response.clearCookie(cookieName, { path: cookieOptions.path, sameSite: cookieOptions.sameSite, secure: cookieOptions.secure });
  const handle = (work: (request: express.Request, response: express.Response) => Promise<void>) => async (request: express.Request, response: express.Response) => {
    response.set("Cache-Control", "private, no-store");
    try { await work(request, response); } catch (error) {
      if (error instanceof MailError) { response.status(error.status).json({ error: error.code }); return; }
      if (error instanceof GraphError) {
        if (error.retryAfter) response.set("Retry-After", error.retryAfter);
        response.status(error.status === 429 ? 429 : error.status === 404 ? 404 : error.status === 401 || error.status === 403 ? 409 : 502)
          .json({ error: error.status === 401 || error.status === 403 ? "mail_reconnect_required" : "mail_provider_error" });
        return;
      }
      console.error("Mail request failed");
      response.status(500).json({ error: "mail_request_failed" });
    }
  };

  app.post("/api/mail/connect", handle(async (request, response) => {
    const user = identity(request);
    const result = await mail.connect(user);
    response.cookie(cookieName, result.binding, cookieOptions).json({ url: result.url });
  }));
  app.get("/api/mail/callback", async (request, response) => {
    response.set("Cache-Control", "private, no-store");
    try {
      const state = string(request.query.state, 256);
      const code = string(request.query.code, 4096);
      const binding = cookie(request, cookieName);
      if (!binding) throw new MailError(400, "invalid_oauth_transaction");
      await mail.callback(state, binding, code);
      response.redirect(303, mail.returnUrl);
    } catch {
      clearBinding(response);
      response.redirect(303, mail.returnUrl + "?connect=failed");
    }
  });
  app.post("/api/mail/account/confirm", handle(async (request, response) => {
    const user = identity(request);
    const binding = cookie(request, cookieName);
    if (!binding) throw new MailError(400, "invalid_oauth_transaction");
    const result = await mail.confirm(user, binding);
    clearBinding(response);
    response.json(result);
  }));
  app.get("/api/mail/account", handle(async (request, response) => { response.json(await mail.account(identity(request).userId)); }));
  app.delete("/api/mail/account", handle(async (request, response) => {
    await mail.disconnect(identity(request).userId);
    clearBinding(response);
    response.status(204).end();
  }));
  for (const [path, folder] of [["/api/mail/inbox", "inbox"], ["/api/mail/sent", "sentitems"]] as const) {
    app.get(path, handle(async (request, response) => {
      const cursor = request.query.cursor === undefined ? undefined : string(request.query.cursor, 6000);
      response.json(await mail.list(identity(request).userId, folder, cursor));
    }));
  }
  app.get("/api/mail/messages/:id", handle(async (request, response) => {
    const id = string(request.params.id, 1000);
    response.json(await mail.detail(identity(request).userId, id));
  }));
  for (const [path, action] of [["/api/mail/send", "send"], ["/api/mail/messages/:id/reply", "reply"],
    ["/api/mail/messages/:id/reply-all", "reply-all"], ["/api/mail/messages/:id/forward", "forward"]] as const) {
    app.post(path, handle(async (request, response) => {
      const user = identity(request);
      const key = string(request.get("Idempotency-Key"), 100);
      const body = request.body;
      if (!body || typeof body !== "object") throw new MailError(400, "invalid_input");
      const content = string(body.content, 20000);
      const to = action === "send" || action === "forward" ? addresses(body.to, true) : undefined;
      const cc = action === "send" ? addresses(body.cc) : undefined;
      const subject = action === "send" ? string(body.subject, 500) : undefined;
      const id = action === "send" ? undefined : string(request.params.id, 1000);
      const retryAfter = sendLimiter.check(user.userId);
      if (retryAfter !== null) {
        response.set("Retry-After", String(retryAfter));
        throw new MailError(429, "mail_send_rate_limited");
      }
      const result = await mail.send(user.userId, key, action, id, { to, cc, subject, content });
      response.status(result.status === "accepted" ? 202 : 200).json(result);
    }));
  }
}
