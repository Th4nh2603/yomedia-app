import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { posix } from "node:path";
import { Writable } from "node:stream";
import SftpClient from "ssh2-sftp-client";
import { MAX_BYTES } from "../application/service.js";

export function writeKeyVersion(): number {
  const value = process.env.UPLOAD_KEY_VERSION ?? "1";
  if (!/^[1-9][0-9]{0,5}$/.test(value)) throw new Error("Invalid upload key version");
  return Number(value);
}

function encryptionKey(version: number) {
  const key = process.env["UPLOAD_KEY_V" + version + "_HEX"] ?? (version === 1 ? process.env.UPLOAD_KEY_HEX : undefined);
  if (!key || !/^[0-9a-f]{64}$/i.test(key)) throw new Error("Invalid upload encryption key");
  return Buffer.from(key, "hex");
}

async function withStorage<T>(storageKey: string, operation: (client: SftpClient, destination: string, signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(60000);
  const limit = signal ? AbortSignal.any([signal, timeout]) : timeout;
  limit.throwIfAborted();
  const { SFTP_HOST, SFTP_USERNAME, SFTP_PASSWORD, SFTP_PRIVATE_KEY_PATH, SFTP_DIRECTORY, SFTP_HOST_FINGERPRINT } = process.env;
  const port = Number(process.env.SFTP_PORT ?? 22);
  if (!SFTP_HOST || !SFTP_USERNAME || Boolean(SFTP_PASSWORD) === Boolean(SFTP_PRIVATE_KEY_PATH) || !SFTP_DIRECTORY?.startsWith("/") ||
      !/^SHA256:[A-Za-z0-9+/]{43}$/.test(SFTP_HOST_FINGERPRINT ?? "") ||
      !/^[0-9a-f-]{36}$/.test(storageKey) ||
      !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid upload storage configuration");
  const client = new SftpClient();
  const destination = posix.join(SFTP_DIRECTORY, storageKey);
  const abort = () => { void client.end().catch(() => {}); };
  limit.addEventListener("abort", abort, { once: true });
  try {
    await client.connect({
      host: SFTP_HOST, port, username: SFTP_USERNAME, readyTimeout: 10000,
      ...(SFTP_PRIVATE_KEY_PATH ? { privateKey: await readFile(SFTP_PRIVATE_KEY_PATH) } : { password: SFTP_PASSWORD }),
      hostHash: "sha256",
      ...(process.env.SFTP_ED25519_ONLY === "1" ? { algorithms: { serverHostKey: ["ssh-ed25519" as const] } } : {}),
      hostVerifier: (hex: string) => "SHA256:" + Buffer.from(hex, "hex").toString("base64").replace(/=+$/, "") === SFTP_HOST_FINGERPRINT
    });
    limit.throwIfAborted();
    const result = await operation(client, destination, limit);
    limit.throwIfAborted();
    return result;
  } finally {
    limit.removeEventListener("abort", abort);
    await client.end().catch(() => {});
  }
}

export async function store(storageKey: string, bytes: Buffer, version: number, signal?: AbortSignal): Promise<void> {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(version), nonce);
  cipher.setAAD(Buffer.from(storageKey));
  const encrypted = Buffer.concat([nonce, cipher.update(bytes), cipher.final(), cipher.getAuthTag()]);
  await withStorage(storageKey, async (client, destination, limit) => {
    const temporary = destination + ".pending";
    try {
      await client.put(encrypted, temporary);
      limit.throwIfAborted();
      await client.rename(temporary, destination);
    } catch (error) {
      if (!limit.aborted) await client.delete(temporary, true).catch(() => {});
      throw error;
    }
  }, signal);
}

export async function retrieve(storageKey: string, expectedBytes: number, version: number): Promise<Buffer> {
  if (!Number.isSafeInteger(expectedBytes) || expectedBytes < 1 || expectedBytes > MAX_BYTES) {
    throw new Error("Invalid stored size");
  }
  const expectedSize = expectedBytes + 28;
  const encrypted = await withStorage(storageKey, async (client, destination) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const output = new Writable({
      write(chunk: Buffer, _encoding, done) {
        size += chunk.length;
        if (size > expectedSize) { done(new Error("Invalid stored size")); return; }
        chunks.push(chunk);
        done();
      }
    });
    await client.get(destination, output);
    if (size !== expectedSize) throw new Error("Invalid stored size");
    return Buffer.concat(chunks, size);
  });
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(version), encrypted.subarray(0, 12));
  decipher.setAAD(Buffer.from(storageKey));
  decipher.setAuthTag(encrypted.subarray(-16));
  return Buffer.concat([decipher.update(encrypted.subarray(12, -16)), decipher.final()]);
}

export async function removeStored(storageKey: string, includeStaging = false, signal?: AbortSignal): Promise<void> {
  await withStorage(storageKey, async (client, destination, limit) => {
    const files = includeStaging ? [destination + ".pending", destination] : [destination];
    for (const file of files) {
      limit.throwIfAborted();
      try { await client.delete(file); }
      catch (error) {
        limit.throwIfAborted();
        if (await client.exists(file) !== false) throw error;
      }
    }
  }, signal);
}
