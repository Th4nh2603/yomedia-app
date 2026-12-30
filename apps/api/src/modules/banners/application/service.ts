import { bannerNames, Directory, sftpUploadLimit, type BannerList, type BannerReview, type BannerTarget, type DemoBanner, type SftpSettings } from "@yomedia-app/shared";

export type Row = BannerReview & { clientId: string; cleanup: boolean; targetKey?: string };
export interface Repository {
  published(ownerId?: string, selected?: string): Promise<Row[]>;
  find(id: string): Promise<Row | undefined>;
  existing(owner: string, key: string): Promise<Row | undefined>;
  save(row: Row): Promise<void>;
  count(owner: string): Promise<number>;
  pending(): Promise<number>;
  list(owner?: string, cursor?: string, history?: boolean): Promise<BannerList>;
  cleanup(): Promise<string[]>;
  cleaned(id: string): Promise<void>;
}
interface Dependencies {
  demoSource(server: string, directory: string): string | undefined;
  repo: Repository;
  storage: {
    write(id: string, buffers: Buffer[]): Promise<void>;
    read(id: string, index: number): Promise<Buffer>;
    remove(id: string): Promise<void>;
  };
  scan(bytes: Buffer): Promise<boolean>;
  uuid(): string;
  lock<T>(key: string, run: (signal: AbortSignal) => Promise<T>): Promise<T | undefined>;
  server(id: string): Promise<SftpSettings>;
  upload(admin: string, server: string, path: string, bytes: Buffer, overwrite: boolean, expected: SftpSettings): Promise<void>;
}
export class ReviewError extends Error {
  constructor(readonly status: number, code: string, readonly file?: string) { super(code); }
}
export function reviewView(row: Row): BannerReview {
  const { clientId: _clientId, targetKey: _targetKey, cleanup: _cleanup, ...view } = row;
  return view;
}
const now = () => new Date().toISOString();
export function createBanners({ repo, storage, scan, uuid, lock, server, upload, demoSource }: Dependencies) {
  async function exclusive<T>(key: string, run: (signal: AbortSignal) => Promise<T>) {
    const result = await lock("banner:" + key, run);
    if (result === undefined) throw new ReviewError(409, "BUSY");
    return result;
  }
  async function remove(id: string) {
    try {
      await storage.remove(id);
      await repo.cleaned(id);
    } catch { console.warn("Banner cleanup will retry", id); }
  }
  async function active(id: string) {
    const row = await repo.find(id);
    if (!row) throw new ReviewError(404, "MISSING");
    if (row.status !== "pending" && row.status !== "partial") throw new ReviewError(409, "CLOSED");
    return row;
  }
  async function finish(row: Row) {
    row.cleanup = true;
    row.updatedAt = now();
    await repo.save(row);
    await remove(row.id);
    return reviewView(row);
  }
  return {
    async published(ownerId?: string, selected?: string): Promise<DemoBanner[]> {
      const rows = await repo.published(ownerId, selected);
      return rows.flatMap(row => {
        if (row.status !== "published" || !row.destination || (ownerId && row.ownerId !== ownerId)) return [];
        const source = demoSource(row.destination.server, row.destination.directory);
        const html = row.files.find(file => /\.html$/i.test(file.name))?.name;
        if (!source || !html) return [];
        const videos = row.files.filter(file => /\.(mp4|mov|webm)$/i.test(file.name)).map(file => file.name);
        return [{ id: row.id, source, html, videos, publishedAt: row.updatedAt }];
      });
    },
    list: repo.list,
    pending: repo.pending,
    async cleanup() {
      for (const id of await repo.cleanup()) await remove(id);
    },
    async submit(ownerId: string, clientId: string, names: unknown, buffers: Buffer[]) {
      const parsed = bannerNames.safeParse(names);
      if (!parsed.success || parsed.data.length !== buffers.length ||
          buffers.some(bytes => !bytes.length || bytes.length > sftpUploadLimit)) throw new ReviewError(400, "INVALID");
      return exclusive("owner:" + ownerId, async signal => {
        const existing = await repo.existing(ownerId, clientId);
        if (existing) return { id: existing.id };
        if (await repo.count(ownerId) >= 30) throw new ReviewError(429, "QUEUE_FULL");
        for (const bytes of buffers) {
          signal.throwIfAborted();
          const clean = await scan(bytes).catch(() => { throw new ReviewError(503, "SCANNER_UNAVAILABLE"); });
          if (!clean) throw new ReviewError(422, "SCAN_REJECTED");
        }
        const id = uuid();
        const row: Row = {
          id, clientId, ownerId, createdAt: now(), updatedAt: now(), status: "pending",
          files: parsed.data.map((name, i) => ({ name, size: buffers[i].length })),
          history: [], cleanup: false
        };
        try {
          await storage.write(id, buffers);
          signal.throwIfAborted();
          await repo.save(row);
        } catch (error) {
          if (!await repo.find(id)) await storage.remove(id);
          throw error;
        }
        return { id };
      });
    },
    async preview(id: string, index: number) {
      const row = await active(id);
      if (!row.files[index]) throw new ReviewError(404, "MISSING");
      return storage.read(id, index);
    },
    reject(admin: string, id: string) {
      return exclusive(id, async signal => {
        const row = await active(id);
        if (row.status === "partial") throw new ReviewError(409, "PARTIAL");
        signal.throwIfAborted();
        row.status = "rejected";
        row.admin = admin;
        row.history.push({ admin, at: now(), action: "rejected" });
        return finish(row);
      });
    },
    publish(admin: string, id: string, target: BannerTarget) {
      return exclusive(id, async signal => {
        const row = await active(id);
        const settings = await server(target.server);
        const key = JSON.stringify([target.server, target.directory, settings.host, settings.port,
          settings.username, settings.hostFingerprint, settings.rootDirectory]);
        if (row.status === "partial" && row.targetKey !== key) throw new ReviewError(409, "DESTINATION_CHANGED");
        const prefix = (target.directory === "/" ? "" : target.directory) + "/";
        if (row.files.some(file => !Directory.safeParse(prefix + file.name).success))
          throw new ReviewError(400, "UPLOAD_PATH");
        row.targetKey = key;
        row.destination = { server: target.server, directory: target.directory, label: settings.name };
        row.admin = admin;
        delete row.error;
        // Publish the entry point last, after its assets are available.
        const order = row.files.map((file, i) => ({ file, i }))
          .sort((a, b) => Number(/\.html$/i.test(a.file.name)) - Number(/\.html$/i.test(b.file.name)));
        for (const { file, i } of order) {
          if (file.published) continue;
          const path = prefix + file.name;
          signal.throwIfAborted();
          try {
            const bytes = await storage.read(id, i);
            if (bytes.length !== file.size) throw new Error("SIZE");
            await upload(admin, target.server, path, bytes, target.overwrite.includes(file.name), settings);
          } catch (e) {
            const conflict = e instanceof Error && e.message === "FILE_EXISTS";
            row.error = conflict ? "FILE_EXISTS" : e instanceof Error && e.message === "DESTINATION_CHANGED"
              ? "DESTINATION_CHANGED" : "UPLOAD_FAILED";
            row.updatedAt = now();
            row.history.push({ admin, at: now(), action: row.error, detail: path });
            await repo.save(row);
            throw new ReviewError(conflict ? 409 : 502, row.error, file.name);
          }
          file.published = true;
          row.status = "partial";
          row.updatedAt = now();
          row.history.push({ admin, at: now(), action: "uploaded", detail: path });
          await repo.save(row);
        }
        row.status = "published";
        row.history.push({ admin, at: now(), action: "published" });
        return finish(row);
      });
    }
  };
}
export type Banners = ReturnType<typeof createBanners>;
