import { readFile } from "node:fs/promises";
import { SftpConfig, type SftpSource } from "@yomedia-app/shared";
import { accessSource } from "./source.js";
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { createConnection } from "node:net";
import { posix } from "node:path";
import Client from "ssh2-sftp-client";
import type { SftpSettings, SftpListing } from "@yomedia-app/shared";
import { SftpError, type Stored } from "../application/service.js";

function key(version: number) {
  const hex = process.env["SFTP_MANAGER_KEY_V" + version + "_HEX"];
  if (!Number.isSafeInteger(version) || version < 1 || !hex || !/^[a-f0-9]{64}$/i.test(hex))
    throw new SftpError(503, "KEY_CONFIG");
  return Buffer.from(hex, "hex");
}
function context(id: string, s: SftpSettings) {
  return Buffer.from(JSON.stringify([id, s.host, s.port, s.username, s.authType, s.hostFingerprint, s.rootDirectory]));
}
function check(s: SftpSettings) {
  const hosts = (process.env.SFTP_MANAGER_ALLOWED_HOSTS ?? "").toLowerCase().split(",").map(h => h.trim());
  const ports = (process.env.SFTP_MANAGER_ALLOWED_PORTS ?? "22,2222").split(",").map(p => p.trim());
  if (!hosts.includes(s.host) || !ports.includes(String(s.port))) throw new SftpError(403, "DESTINATION");
}
export async function resolveDirectory(client: Pick<Client, "exists" | "realPath">, root: string, path: string) {
  let dir = "/";
  for (const part of (root + "/" + path).split("/").filter(Boolean)) {
    if (part === "." || part === "..") throw new SftpError(400, "INVALID");
    dir = posix.join(dir, part);
    if (await client.exists(dir) !== "d") throw new SftpError(403, "DIRECTORY");
  }
  if (await client.realPath(dir) !== dir) throw new SftpError(403, "DIRECTORY");
  return dir;
}
export async function deleteFile(client: Client, root: string, path: string) {
  const dir = await resolveDirectory(client, root, posix.dirname(path));
  const target = posix.join(dir, posix.basename(path));
  const type = await client.exists(target);
  if (!type) throw new SftpError(404, "FILE_MISSING");
  if (type !== "-" || await client.realPath(target) !== target ||
      ((await client.stat(target)).mode & 0o170000) !== 0o100000)
    throw new SftpError(403, "DELETE_PATH");
  await client.delete(target);
}

export async function uploadFile(client: Client, root: string, path: string, bytes: Buffer, overwrite: boolean) {
  const parent = posix.dirname(path);
  const dir = await resolveDirectory(client, root, parent);
  const target = posix.join(dir, posix.basename(path));
  const existing = await client.exists(target);
  if (existing && (existing !== "-" || await client.realPath(target) !== target))
    throw new SftpError(403, "UPLOAD_PATH");
  if (existing && !overwrite) throw new SftpError(409, "FILE_EXISTS");
  const previous = existing ? await client.stat(target) : undefined;
  const temporary = posix.join(dir, "." + randomUUID() + ".pending");
  try {
    await client.put(bytes, temporary, { writeStreamOptions: { mode: 0o600 } });
    if ((await client.stat(temporary)).size !== bytes.length) throw new SftpError(502, "UPLOAD_WRITE");
    await client.chmod(temporary, previous ? previous.mode & 0o777 : 0o644);
    await resolveDirectory(client, root, parent);
    if (previous) {
      if (await client.exists(target) !== "-" || await client.realPath(target) !== target)
        throw new SftpError(409, "SOURCE_CHANGED");
      const latest = await client.stat(target);
      if (latest.size !== previous.size || latest.modifyTime !== previous.modifyTime || latest.mode !== previous.mode)
        throw new SftpError(409, "SOURCE_CHANGED");
      await client.posixRename(temporary, target);
    } else {
      // Standard SFTP rename fails if a concurrent upload created the destination.
      await client.rename(temporary, target);
    }
  } catch (error) {
    await client.delete(temporary, true).catch(() => {});
    if (error instanceof SftpError) throw error;
    throw new SftpError(502, "UPLOAD_WRITE");
  }
}
const active = new Map<string, number>();
export function environmentConnection(env: NodeJS.ProcessEnv) {
  if (!env.SFTP_HOST) return;
  const password = env.SFTP_PASSWORD;
  const keyPath = env.SFTP_PRIVATE_KEY_PATH;
  const ed25519 = env.SFTP_ED25519_ONLY === "1";
  const browseRoot = env.SFTP_MANAGER_ROOT || env.SFTP_DIRECTORY;
  const parsed = SftpConfig.safeParse({
    name: "YoMedia Default", host: env.SFTP_HOST, port: Number(env.SFTP_PORT ?? 22),
    username: env.SFTP_USERNAME, authType: keyPath ? "PRIVATE_KEY" : "PASSWORD",
    rootDirectory: browseRoot === "/" ? "/" : browseRoot?.replace(/\/+$/, ""),
    hostFingerprint: env.SFTP_HOST_FINGERPRINT, isEnabled: true
  });
  if (!parsed.success || Boolean(password) === Boolean(keyPath)) {
    console.warn("Invalid SFTP environment configuration. Default connection unavailable.");
    return;
  }
  const settings = parsed.data;
  const credentials = () => keyPath ? readFile(keyPath, "utf8") : password!;
  return {
    settings,
    async deleteFile(path: string) {
      return withClient(settings, await credentials(), ed25519, client =>
        deleteFile(client, settings.rootDirectory, path));
    },
    async upload(path: string, bytes: Buffer, overwrite: boolean) {
      return withClient(settings, await credentials(), ed25519, client =>
        uploadFile(client, settings.rootDirectory, path, bytes, overwrite), 120000);
    },
    async source(path: string, update?: SftpSource) {
      return withClient(settings, await credentials(), ed25519, client =>
        accessSource(client, settings, path, resolveDirectory, update));
    },
    async list(path: string) {
      return readDirectory(settings, await credentials(), path, ed25519);
    }
  };
}

async function readDirectory(s: SftpSettings, secret: string, path: string, ed25519 = false): Promise<SftpListing> {
  return withClient<SftpListing>(s, secret, ed25519, async client => {
    const dir = await resolveDirectory(client, s.rootDirectory, path);
    const entries = await client.list(dir);
    return { path, items: entries.map(f => ({
      name: f.name, type: f.type === "d" ? "directory" : f.type === "-" ? "file" : "link",
      size: f.type === "-" ? f.size : null, modifiedAt: new Date(f.modifyTime).toISOString(),
      permissions: f.rights.user + f.rights.group + f.rights.other
    })) };
  });
}

async function withClient<T>(s: SftpSettings, secret: string, ed25519: boolean, operation: (client: Client) => Promise<T>, timeout = 15000): Promise<T> {
  if ((active.get(s.host) ?? 0) >= 5) throw new SftpError(429, "BUSY");
  const client = new Client();
  const sock = createConnection({ host: s.host, port: s.port });
  active.set(s.host, (active.get(s.host) ?? 0) + 1);
  let timer: NodeJS.Timeout | undefined;
  async function read(): Promise<T> {
    await client.connect({
      sock, host: s.host, port: s.port, username: s.username, readyTimeout: 10000,
      ...(s.authType === "PASSWORD" ? { password: secret } : { privateKey: secret }),
      hostHash: "sha256",
      ...(ed25519 ? { algorithms: { serverHostKey: ["ssh-ed25519" as const] } } : {}),
      hostVerifier: (hex: string) => "SHA256:" + Buffer.from(hex, "hex").toString("base64").replace(/=+$/, "") === s.hostFingerprint
    });
    return operation(client);
  }
  try {
    return await Promise.race([read(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new SftpError(504, "TIMEOUT")), timeout);
    })]);
  } catch (error) {
    if (error instanceof SftpError) throw error;
    throw new SftpError(502, "REMOTE");
  } finally {
    clearTimeout(timer);
    void client.end().catch(() => {});
    sock.destroy();
    const remaining = active.get(s.host)! - 1;
    if (remaining) active.set(s.host, remaining);
    else active.delete(s.host);
  }
}
export const sftpClient = {
  check,
  async deleteFile(s: SftpSettings, secret: string, path: string) {
    check(s);
    return withClient(s, secret, false, client => deleteFile(client, s.rootDirectory, path));
  },
  async upload(s: SftpSettings, secret: string, path: string, bytes: Buffer, overwrite: boolean) {
    check(s);
    return withClient(s, secret, false, client => uploadFile(client, s.rootDirectory, path, bytes, overwrite), 120000);
  },
  async source(s: SftpSettings, secret: string, path: string, update?: SftpSource) {
    check(s);
    return withClient(s, secret, false, client => accessSource(client, s, path, resolveDirectory, update));
  },
  async list(s: SftpSettings, secret: string, path: string) {
    check(s);
    return readDirectory(s, secret, path);
  },
  seal(id: string, secret: string, settings: SftpSettings) {
    const keyVersion = Number(process.env.SFTP_MANAGER_KEY_VERSION ?? 1);
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key(keyVersion), nonce);
    cipher.setAAD(context(id, settings));
    return { keyVersion, encryptedSecret: Buffer.concat([nonce, cipher.update(secret), cipher.final(), cipher.getAuthTag()]) };
  },
  open(row: Stored) {
    const bytes = row.encryptedSecret;
    const cipher = createDecipheriv("aes-256-gcm", key(row.keyVersion), bytes.subarray(0, 12));
    cipher.setAAD(context(row.id, row));
    cipher.setAuthTag(bytes.subarray(-16));
    return Buffer.concat([cipher.update(bytes.subarray(12, -16)), cipher.final()]).toString();
  }
};
