import { getAuth } from "@clerk/express";
import { Router, type Express, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { bannerDestination, bannerFileLimit, sftpUploadLimit } from "@yomedia-app/shared";
import { ReviewError, type Banners } from "../application/service.js";

function identity(req: Request) {
  const auth = getAuth(req);
  return auth.isAuthenticated && req.get("authorization")?.startsWith("Bearer ") ? auth.userId : null;
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const multipart = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: sftpUploadLimit + 1, files: bannerFileLimit, fields: 1, fieldSize: 8192
} }).array("files", bannerFileLimit);

export function registerBanners(app: Express, service: Banners, isAdmin: (id: string) => Promise<boolean>,
  active: (id: string) => Promise<boolean>, identify = identity) {
  const router = Router();
  router.use(async (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    const id = identify(req);
    if (!id) throw new ReviewError(401, "UNAUTHORIZED");
    if (!await active(id)) throw new ReviewError(403, "FORBIDDEN");
    res.locals.owner = id;
    next();
  });
  router.get("/", async (_req, res) => {
    const owner = res.locals.owner;
    const [pending, closed] = await Promise.all([service.list(owner), service.list(owner, undefined, true)]);
    res.json({ rows: [...pending.rows, ...closed.rows], pending: pending.pending });
  });
  router.get("/published", async (req, res) => {
    const selected = req.query.banner;
    if (selected !== undefined && (typeof selected !== "string" || !uuid.test(selected)))
      throw new ReviewError(400, "INVALID");
    const owner = res.locals.owner;
    res.json(await service.published(await isAdmin(owner) ? undefined : owner, selected));
  });
  router.use("/admin", async (_req, res, next) => {
    if (!await isAdmin(res.locals.owner)) throw new ReviewError(403, "FORBIDDEN");
    next();
  });
  router.get("/admin", async (req, res) => {
    if (req.query.count === "1") return void res.json({ pending: await service.pending() });
    const cursor = req.query.cursor;
    if (cursor && (typeof cursor !== "string" || !uuid.test(cursor))) throw new ReviewError(400, "INVALID");
    res.json(await service.list(undefined, cursor || undefined, req.query.history === "1"));
  });
  router.get("/admin/:id/files/:index", async (req, res) => {
    const bytes = await service.preview(req.params.id, Number(req.params.index));
    res.set("Content-Disposition", "attachment").type("application/octet-stream").send(bytes);
  });
  router.post("/admin/:id/reject", async (req, res) => {
    res.json(await service.reject(res.locals.owner, req.params.id));
  });
  router.post("/admin/:id/publish", async (req, res) => {
    const target = bannerDestination.safeParse(req.body);
    if (!target.success) throw new ReviewError(400, "INVALID");
    res.json(await service.publish(res.locals.owner, req.params.id, target.data));
  });
  const receiving = new Set<string>();
  router.post("/:key", async (req, res) => {
    const owner = res.locals.owner;
    if (!uuid.test(req.params.key)) throw new ReviewError(400, "INVALID");
    if (req.query.owner !== undefined && req.query.owner !== owner) throw new ReviewError(403, "FORBIDDEN");
    if (receiving.has(owner) || receiving.size >= 2) throw new ReviewError(429, "BUSY");
    receiving.add(owner);
    try {
      await new Promise<void>((ok, fail) => {
        const abort = () => fail(new ReviewError(400, "INTERRUPTED"));
        const timer = setTimeout(() => req.destroy(new Error("Banner request timeout")), 180000);
        req.once("aborted", abort);
        multipart(req, res, error => {
          clearTimeout(timer);
          req.off("aborted", abort);
          if (error) fail(error); else ok();
        });
      });
      let names: unknown;
      try { names = JSON.parse(req.body?.names); } catch { throw new ReviewError(400, "INVALID"); }
      if (!Array.isArray(req.files)) throw new ReviewError(400, "INVALID");
      res.json(await service.submit(owner, req.params.key, names, req.files.map(f => f.buffer)));
    } finally { receiving.delete(owner); }
  });
  router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (error instanceof ReviewError) return void res.status(error.status).json({ error: error.message, file: error.file });
    if (error instanceof multer.MulterError) return void res.status(413).json({ error: "LIMIT" });
    next(error);
  });
  app.use("/api/banners", router);
}
