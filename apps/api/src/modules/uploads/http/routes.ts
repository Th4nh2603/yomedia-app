import { getAuth } from "@clerk/express";
import type { Express, Request, Response } from "express";
import type { UploadResponse } from "@yomedia-app/shared";
import multer from "multer";
import { MAX_BYTES, UploadError, type UploadService } from "../application/service.js";

const multipart = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES + 1, files: 1, fields: 0 } }).single("file");

function receive(request: Request, response: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => request.destroy(new Error("Upload timed out")), 60000);
    const aborted = () => { clearTimeout(timer); reject(new Error("Upload interrupted")); };
    request.once("aborted", aborted);
    multipart(request, response, (error: unknown) => {
      clearTimeout(timer);
      request.off("aborted", aborted);
      if (error) reject(error); else resolve();
    });
  });
}

function sendError(error: unknown, response: Response) {
  if (!(error instanceof UploadError)) throw error;
  if (!response.destroyed) response.status(error.status).json({ error: error.message });
}

export function registerUploadRoutes(app: Express, uploads: UploadService) {
  const authorizedUser = async (request: Request, response: Response) => {
    const { isAuthenticated, userId } = getAuth(request);
    if (!request.get("authorization")?.startsWith("Bearer ") || !isAuthenticated || !userId) {
      response.status(401).json({ error: "Sign in to access files" }); return;
    }
    if (!await uploads.hasAccess(userId)) {
      response.status(403).json({ error: "File access has not been granted" }); return;
    }
    return userId;
  };
  app.get("/api/files", async (request, response) => {
    const ownerId = await authorizedUser(request, response);
    if (!ownerId) return;
    const after = request.query.after;
    if (after !== undefined && (typeof after !== "string" || !/^[0-9a-f-]{36}$/.test(after))) {
      response.status(400).json({ error: "Invalid cursor" }); return;
    }
    response.set("Cache-Control", "private, no-store").json(await uploads.list(ownerId, after));
  });
  app.get("/api/files/:fileId/download", async (request, response) => {
    const ownerId = await authorizedUser(request, response);
    if (!ownerId) return;
    try {
      const file = await uploads.download(ownerId, request.params.fileId);
      const name = file.name.replace(/[\u0000-\u001f\u007f]/g, "_");
      response.attachment(name).type("application/octet-stream").set({
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"
      }).send(file.bytes);
    } catch (error) { sendError(error, response); }
  });
  app.delete("/api/files/:fileId", async (request, response) => {
    const ownerId = await authorizedUser(request, response);
    if (!ownerId) return;
    try {
      await uploads.delete(ownerId, request.params.fileId);
      response.status(204).end();
    } catch (error) { sendError(error, response); }
  });
  app.post("/api/files", async (request, response) => {
    const userId = await authorizedUser(request, response);
    if (!userId) return;
    if (!request.is("multipart/form-data")) { response.status(415).json({ error: "Expected multipart upload" }); return; }
    const controller = new AbortController();
    const disconnected = () => controller.abort();
    let release: (() => void) | undefined;
    try {
      release = uploads.reserveTransfer();
      response.once("close", disconnected);
      try { await receive(request, response); }
      catch (error) {
        if (!response.destroyed) {
          const tooLarge = error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE";
          response.status(tooLarge ? 413 : 400).json({ error: tooLarge ? "Max file size is 25 MiB" : "Expected one file" });
        }
        return;
      }
      if (response.destroyed) return;
      const file = request.file;
      const id = await uploads.upload(userId, file && { name: file.originalname, bytes: file.buffer, size: file.size }, controller.signal);
      const body: UploadResponse = { fileId: id };
      response.status(201).json(body);
    } catch (error) { sendError(error, response); }
    finally { response.off("close", disconnected); release?.(); }
  });
}
