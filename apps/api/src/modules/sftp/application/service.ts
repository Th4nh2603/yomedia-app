import { SftpActivityQuery, type SftpActivityFilter, type SftpActivityPage, SftpSource, SftpSourcePath, sftpUploadLimit } from "@yomedia-app/shared";
import { Directory, SftpConfig, SftpInput, type SftpSettings, type SftpListing } from "@yomedia-app/shared";

export class SftpError extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}
export type Stored = SftpSettings & {
  id: string; encryptedSecret: Uint8Array; keyVersion: number;
  lastTestAt: Date | null; lastTestSuccess: boolean | null;
};
export type Event = { userId: string; connectionId: string | null; action: string; path?: string; success: boolean };
export interface Repository {
  activity(filter: SftpActivityFilter): Promise<SftpActivityPage>;
  all(): Promise<Stored[]>;
  find(id: string): Promise<Stored | null>;
  save(row: Stored, event: Event): Promise<void>;
  remove(id: string, event: Event): Promise<void>;
  record(event: Event, row?: Stored): Promise<void>;
}
interface Adapter {
  deleteFile(settings: SftpSettings, secret: string, path: string): Promise<void>;
  upload(settings: SftpSettings, secret: string, path: string, bytes: Buffer, overwrite: boolean): Promise<void>;
  source(settings: SftpSettings, secret: string, path: string, update?: SftpSource): Promise<SftpSource>;
  check(settings: SftpSettings): void;
  seal(id: string, secret: string, settings: SftpSettings): Pick<Stored, "encryptedSecret" | "keyVersion">;
  open(row: Stored): string;
  list(settings: SftpSettings, secret: string, path: string): Promise<SftpListing>;
}
function view(row: Stored) {
  const config = SftpConfig.strip().parse(row);
  return { ...config, id: row.id, source: "database" as const, lastTestAt: row.lastTestAt, lastTestSuccess: row.lastTestSuccess };
}
const edit = SftpInput.partial({ secret: true });
interface EnvironmentConnection {
  deleteFile(path: string): Promise<void>;
  upload(path: string, bytes: Buffer, overwrite: boolean): Promise<void>;
  source(path: string, update?: SftpSource): Promise<SftpSource>;
  settings: SftpSettings;
  list(path: string): Promise<SftpListing>;
}
export function createSftpService(repo: Repository, remote: Adapter, randomUUID: () => string, env?: EnvironmentConnection,
  publicSource?: (id: string, path: string) => string | undefined) {
  let lastTestAt: Date | null = null;
  let lastTestSuccess: boolean | null = null;
  function envView() {
    if (!env) throw new SftpError(404, "MISSING");
    return { ...SftpConfig.strip().parse(env.settings), id: "env", source: "env" as const, lastTestAt, lastTestSuccess };
  }
  async function load(id: string) {
    if (id === "env") throw new SftpError(403, "READ_ONLY");
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new SftpError(400, "INVALID");
    const row = await repo.find(id);
    if (!row) throw new SftpError(404, "MISSING");
    return row;
  }
  return {
    async activity(query: unknown) {
      const parsed = SftpActivityQuery.safeParse(query);
      if (!parsed.success) throw new SftpError(400, "INVALID");
      return repo.activity(parsed.data);
    },
    all: async () => {
      const rows = (await repo.all()).map(view);
      return env ? [envView(), ...rows] : rows;
    },
    get: async (id: string) => id === "env" ? envView() : view(await load(id)),
    async deleteFile(userId: string, id: string, rawPath: unknown) {
      const parsed = Directory.safeParse(rawPath);
      if (!parsed.success || parsed.data === "/") throw new SftpError(400, "DELETE_PATH");
      const path = parsed.data;
      const event = { userId, connectionId: id, action: "DELETE_FILE", path, success: false };
      try {
        if (id === "env") {
          if (!env) throw new SftpError(404, "MISSING");
          await env.deleteFile(path);
        } else {
          const row = await load(id);
          if (!row.isEnabled) throw new SftpError(409, "DISABLED");
          remote.check(row);
          await remote.deleteFile(row, remote.open(row), path);
        }
        event.success = true;
      } finally {
        await repo.record(event);
      }
    },
    async upload(userId: string, id: string, rawPath: unknown, bytes: unknown, overwrite: boolean, expected?: SftpSettings) {
      const parsed = Directory.safeParse(rawPath);
      if (!parsed.success || parsed.data === "/") throw new SftpError(400, "UPLOAD_PATH");
      if (!Buffer.isBuffer(bytes) || !bytes.length) throw new SftpError(400, "UPLOAD_EMPTY");
      if (bytes.length > sftpUploadLimit) throw new SftpError(413, "UPLOAD_SIZE");
      const path = parsed.data;
      const event = { userId, connectionId: id, action: "UPLOAD_FILE", path, success: false };
      try {
        if (id === "env") {
          if (!env) throw new SftpError(404, "MISSING");
          await env.upload(path, bytes, overwrite);
        } else {
          const row = await load(id);
          if (!row.isEnabled) throw new SftpError(409, "DISABLED");
          if (expected && (row.host !== expected.host || row.port !== expected.port ||
              row.username !== expected.username || row.rootDirectory !== expected.rootDirectory ||
              row.hostFingerprint !== expected.hostFingerprint)) throw new SftpError(409, "DESTINATION_CHANGED");
          remote.check(row);
          await remote.upload(row, remote.open(row), path, bytes, overwrite);
        }
        event.success = true;
      } finally {
        await repo.record(event);
      }
    },
    async source(userId: string, id: string, rawPath: unknown, change?: { body: unknown }) {
      const parsed = SftpSourcePath.safeParse(rawPath);
      if (!parsed.success) throw new SftpError(400, "SOURCE_PATH");
      const path = parsed.data;
      const event = { userId, connectionId: id, action: change ? "UPDATE_FILE" : "READ_FILE", path, success: false };
      try {
        const input = change && SftpSource.safeParse(change.body);
        if (input && !input.success) throw new SftpError(400, "SOURCE_INVALID");
        let result: SftpSource;
        if (id === "env") {
          if (!env) throw new SftpError(404, "MISSING");
          result = await env.source(path, input?.data);
        } else {
          const row = await load(id);
          if (!row.isEnabled) throw new SftpError(409, "DISABLED");
          remote.check(row);
          result = await remote.source(row, remote.open(row), path, input?.data);
        }
        event.success = true;
        return result;
      } finally {
        await repo.record(event);
      }
    },
    async save(userId: string, body: unknown, id?: string) {
      if (id === "env") throw new SftpError(403, "READ_ONLY");
      const parsed = (id ? edit : SftpInput).safeParse(body);
      if (!parsed.success) throw new SftpError(400, "INVALID");
      const { secret, ...settings } = parsed.data;
      remote.check(settings);
      const old = id ? await load(id) : undefined;
      if (!secret && (!old || old.host !== settings.host || old.port !== settings.port ||
        old.username !== settings.username || old.authType !== settings.authType || old.hostFingerprint !== settings.hostFingerprint))
        throw new SftpError(400, "SECRET_REQUIRED");
      const connectionId = id ?? randomUUID();
      const sealed = remote.seal(connectionId, secret ?? remote.open(old!), settings);
      const row = { ...settings, ...sealed, id: connectionId, lastTestAt: null, lastTestSuccess: null };
      await repo.save(row, { userId, connectionId, action: old ? "UPDATE" : "CREATE", success: true });
      return view(row);
    },
    async remove(userId: string, id: string) {
      await load(id);
      await repo.remove(id, { userId, connectionId: id, action: "DELETE", success: true });
      return { success: true };
    },
    async browse(userId: string, id: string | undefined, path: unknown, test: boolean, body?: unknown) {
      if (!Directory.safeParse(path).success || typeof path !== "string") throw new SftpError(400, "INVALID");
      const event = { userId, connectionId: id ?? null, action: test ? "TEST" : "LIST", path, success: false };
      const row = id && id !== "env" ? await load(id) : undefined;
      const start = Date.now();
      try {
        if (id === "env") {
          if (!env) throw new SftpError(404, "MISSING");
          const result = await env.list(path);
          event.success = true;
          return test ? { success: true, latencyMs: Date.now() - start, checkedAt: new Date() }
          : { ...result, publicSource: id ? publicSource?.(id, result.path) : undefined };
        }
        let settings: SftpSettings;
        let secret: string;
        if (row) {
          settings = row;
          secret = remote.open(row);
        } else {
          const input = SftpInput.safeParse(body);
          if (!input.success) throw new SftpError(400, "INVALID");
          settings = input.data;
          secret = input.data.secret;
        }
        if (!settings.isEnabled) throw new SftpError(409, "DISABLED");
        remote.check(settings);
        const result = await remote.list(settings, secret, path);
        event.success = true;
        return test ? { success: true, latencyMs: Date.now() - start, checkedAt: new Date() }
          : { ...result, publicSource: id ? publicSource?.(id, result.path) : undefined };
      } finally {
        if (test && id === "env") {
          lastTestAt = new Date();
          lastTestSuccess = event.success;
        }
        await repo.record(event, test ? row : undefined);
      }
    }
  };
}
export type SftpService = ReturnType<typeof createSftpService>;
