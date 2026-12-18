import { readFile } from "node:fs/promises";
import { SftpConfig } from "@yomedia-app/shared";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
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
  return {
    settings,
    async list(path: string) {
      const secret = keyPath ? await readFile(keyPath, "utf8") : password!;
      return readDirectory(settings, secret, path, ed25519);
    }
  };
}

async function readDirectory(s: SftpSettings, secret: string, path: string, ed25519 = false): Promise<SftpListing> {
  if ((active.get(s.host) ?? 0) >= 5) throw new SftpError(429, "BUSY");
  const client = new Client();
  const sock = createConnection({ host: s.host, port: s.port });
  active.set(s.host, (active.get(s.host) ?? 0) + 1);
  let timer: NodeJS.Timeout | undefined;
  async function read(): Promise<SftpListing> {
    await client.connect({
      sock, host: s.host, port: s.port, username: s.username, readyTimeout: 10000,
      ...(s.authType === "PASSWORD" ? { password: secret } : { privateKey: secret }),
      hostHash: "sha256",
      ...(ed25519 ? { algorithms: { serverHostKey: ["ssh-ed25519" as const] } } : {}),
      hostVerifier: (hex: string) => "SHA256:" + Buffer.from(hex, "hex").toString("base64").replace(/=+$/, "") === s.hostFingerprint
    });
    const dir = await resolveDirectory(client, s.rootDirectory, path);
    const entries = await client.list(dir);
    return { path, items: entries.map(f => ({
      name: f.name, type: f.type === "d" ? "directory" : f.type === "-" ? "file" : "link",
      size: f.type === "-" ? f.size : null, modifiedAt: new Date(f.modifyTime).toISOString(),
      permissions: f.rights.user + f.rights.group + f.rights.other
    })) };
  }
  try {
    return await Promise.race([read(), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new SftpError(504, "TIMEOUT")), 15000);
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
