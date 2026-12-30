import { getAuth } from "@clerk/express";
import { Router, json, raw, type Express, type Request } from "express";
import { sftpUploadLimit } from "@yomedia-app/shared";
import { SftpError, type SftpService } from "../application/service.js";

function session(req: Request) {
  const auth = getAuth(req);
  return auth.isAuthenticated && req.get("authorization")?.startsWith("Bearer ") ? auth.userId : null;
}

export function registerSftpRoutes(app: Express, service: SftpService,
  isAdmin: (id: string) => Promise<boolean>, identity = session) {
  const router = Router();
  router.use(async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    const userId = identity(req);
    if (!userId) return void res.status(401).json({ error: "UNAUTHORIZED" });
    if (!await isAdmin(userId)) return void res.status(403).json({ error: "FORBIDDEN" });
    res.locals.admin = userId;
    next();
  });
  router.get("/", async (_, res) => { res.json(await service.all()); });
  router.get("/activity", async (req, res) => { res.json(await service.activity(req.query)); });
  router.delete("/:id/file", async (req, res) => {
    await service.deleteFile(res.locals.admin, req.params.id, req.query.path);
    res.json({ success: true });
  });
  router.post("/:id/upload", raw({ type: "application/octet-stream", limit: sftpUploadLimit, inflate: false }), async (req, res) => {
    await service.upload(res.locals.admin, req.params.id, req.query.path, req.body, req.query.overwrite === "1");
    res.status(201).json({ success: true });
  });
  router.get("/:id", async (req, res) => { res.json(await service.get(req.params.id)); });
  router.post("/", async (req, res) => { res.status(201).json(await service.save(res.locals.admin, req.body)); });
  router.patch("/:id", async (req, res) => { res.json(await service.save(res.locals.admin, req.body, req.params.id)); });
  router.delete("/:id", async (req, res) => { res.json(await service.remove(res.locals.admin, req.params.id)); });
  router.post("/test", async (req, res) => { res.json(await service.browse(res.locals.admin, undefined, "/", true, req.body)); });
  router.post("/:id/test", async (req, res) => { res.json(await service.browse(res.locals.admin, req.params.id, "/", true)); });
  router.get("/:id/source", async (req, res) => {
    res.json(await service.source(res.locals.admin, req.params.id, req.query.path));
  });
  router.put("/:id/source", json({ type: "application/vnd.sftp-source+json", limit: "7mb" }), async (req, res) => {
    res.json(await service.source(res.locals.admin, req.params.id, req.query.path, { body: req.body }));
  });
  router.get("/:id/list", async (req, res) => {
    res.json(await service.browse(res.locals.admin, req.params.id, req.query.path ?? "/", false));
  });
  router.use((error: unknown, _: Request, res: import("express").Response, next: import("express").NextFunction) => {
    if (error instanceof SftpError) return void res.status(error.status).json({ error: error.message });
    if ((error as { type?: string }).type === "entity.too.large") return void res.status(413).json({ error: "UPLOAD_SIZE" });
    if ((error as { code?: string })?.code === "P2002") return void res.status(409).json({ error: "DUPLICATE" });
    next(error);
  });
  app.use("/api/admin/sftp/connections", router);
}
