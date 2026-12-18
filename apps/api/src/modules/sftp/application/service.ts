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
  all(): Promise<Stored[]>;
  find(id: string): Promise<Stored | null>;
  save(row: Stored, event: Event): Promise<void>;
  remove(id: string, event: Event): Promise<void>;
  record(event: Event, row?: Stored): Promise<void>;
}
interface Adapter {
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
  settings: SftpSettings;
  list(path: string): Promise<SftpListing>;
}
export function createSftpService(repo: Repository, remote: Adapter, randomUUID: () => string, env?: EnvironmentConnection) {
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
    all: async () => {
      const rows = (await repo.all()).map(view);
      return env ? [envView(), ...rows] : rows;
    },
    get: async (id: string) => id === "env" ? envView() : view(await load(id)),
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
          return test ? { success: true, latencyMs: Date.now() - start, checkedAt: new Date() } : result;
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
        return test ? { success: true, latencyMs: Date.now() - start, checkedAt: new Date() } : result;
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
