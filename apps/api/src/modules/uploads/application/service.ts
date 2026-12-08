export const MAX_BYTES = 25 * 1024 * 1024;

export class ScanRejected extends Error {}

export class UploadError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

type StoredFile = { name: string; bytes: number; storageKey: string; keyVersion: number; status: string };
type NewUpload = Omit<StoredFile, "status"> & { id: string; ownerId: string };
type ListedFile = { id: string; name: string; bytes: number; createdAt: Date; status: string };
type UploadInput = { name: string; bytes: Buffer; size: number };

export interface UploadRepository {
  hasAccess(userId: string): Promise<boolean>;
  list(ownerId: string, after?: string): Promise<ListedFile[]>;
  findDownload(ownerId: string, id: string): Promise<StoredFile | null>;
  findDelete(ownerId: string, id: string): Promise<StoredFile | null>;
  createPending(file: NewUpload): Promise<void>;
  publish(id: string): Promise<boolean>;
  startDeletion(ownerId: string, id: string): Promise<void>;
  finishDeletion(ownerId: string, id: string): Promise<void>;
}

interface UploadDependencies {
  repository: UploadRepository;
  randomUUID(): string;
  extname(name: string): string;
  scan(bytes: Buffer, signal: AbortSignal): Promise<void>;
  store(storageKey: string, bytes: Buffer, version: number, signal: AbortSignal): Promise<void>;
  retrieve(storageKey: string, bytes: number, version: number): Promise<Buffer>;
  removeStored(storageKey: string, includeStaging: boolean, signal: AbortSignal): Promise<void>;
  writeKeyVersion(): number;
  withUploadLock<T>(id: string, action: (signal: AbortSignal) => Promise<T>): Promise<T | undefined>;
}

function validContent(extension: string, bytes: Buffer): boolean {
  switch (extension) {
    case ".mp4": {
      if (bytes.length < 16 || bytes.toString("ascii", 4, 8) !== "ftyp") return false;
      const headerSize = bytes.readUInt32BE(0);
      return headerSize >= 16 && headerSize <= bytes.length;
    }
    case ".html":
    case ".js":
      try { return !new TextDecoder("utf-8", { fatal: true }).decode(bytes).includes("\0"); }
      catch { return false; }
    default: return false;
  }
}

export function createUploadService({
  repository, randomUUID, extname, scan, store, retrieve, removeStored, writeKeyVersion, withUploadLock
}: UploadDependencies) {
  let active = 0;
  // A slot covers the multipart parser as well as the transfer, bounding memory use.
  function reserveTransfer() {
    if (active >= 4) throw new UploadError(429, "Try again later");
    active++;
    return () => { active--; };
  }

  return {
    reserveTransfer,
    hasAccess: (userId: string) => repository.hasAccess(userId),
    async list(ownerId: string, after?: string) {
      const rows = await repository.list(ownerId, after);
      const files = rows.slice(0, 25);
      return { files, nextCursor: rows.length > 25 ? files.at(-1)?.id : null };
    },
    async download(ownerId: string, id: string) {
      const file = await repository.findDownload(ownerId, id);
      if (!file) throw new UploadError(404, "File not found");
      const release = reserveTransfer();
      try {
        const bytes = await retrieve(file.storageKey, file.bytes, file.keyVersion);
        if (!await repository.hasAccess(ownerId)) throw new UploadError(403, "File access has been revoked");
        return { name: file.name, bytes };
      } catch (error) {
        if (error instanceof UploadError) throw error;
        throw new UploadError(503, "Download is temporarily unavailable");
      } finally { release(); }
    },
    async delete(ownerId: string, id: string) {
      const file = await repository.findDelete(ownerId, id);
      if (!file) throw new UploadError(404, "File not found");
      if (file.status === "deleted") return;
      const release = reserveTransfer();
      try {
        const finished = await withUploadLock(id, async signal => {
          await repository.startDeletion(ownerId, id);
          await removeStored(file.storageKey, false, signal);
          signal.throwIfAborted();
          await repository.finishDeletion(ownerId, id);
          return true;
        });
        if (!finished) throw new UploadError(409, "File is being processed. Retry from the file list.");
      } catch (error) {
        if (error instanceof UploadError) throw error;
        throw new UploadError(503, "Delete is temporarily unavailable. Retry from the file list.");
      } finally { release(); }
    },
    async upload(ownerId: string, file: UploadInput | undefined, signal: AbortSignal) {
      if (!file || file.size === 0) throw new UploadError(400, "Choose a non-empty file");
      if (file.size > MAX_BYTES) throw new UploadError(413, "Max file size is 25 MiB");
      if (file.name.length > 255 || !validContent(extname(file.name).toLowerCase(), file.bytes)) {
        throw new UploadError(415, "Expected MP4, HTML or JavaScript");
      }
      try {
        await scan(file.bytes, signal);
        signal.throwIfAborted();
        if (!await repository.hasAccess(ownerId)) throw new UploadError(403, "Upload access has been revoked");
        const id = randomUUID();
        const storageKey = randomUUID();
        const keyVersion = writeKeyVersion();
        // Preserve pending metadata when the SFTP or database outcome is uncertain.
        const finished = await withUploadLock(id, async lockSignal => {
          const transfer = AbortSignal.any([lockSignal, signal]);
          transfer.throwIfAborted();
          await repository.createPending({ id, ownerId, storageKey, keyVersion, name: file.name, bytes: file.size });
          await store(storageKey, file.bytes, keyVersion, transfer);
          transfer.throwIfAborted();
          return repository.publish(id);
        });
        if (!finished) throw new Error("Unable to publish stored upload");
        return id;
      } catch (error) {
        if (error instanceof UploadError) throw error;
        if (error instanceof ScanRejected) throw new UploadError(422, "File rejected by malware scanner");
        throw new UploadError(503, "Upload is temporarily unavailable");
      }
    }
  };
}

export type UploadService = ReturnType<typeof createUploadService>;
