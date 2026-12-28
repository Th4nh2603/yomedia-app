import { createHash, randomUUID } from "node:crypto";
import { posix } from "node:path";
import { once } from "node:events";
import type Client from "ssh2-sftp-client";
import { sourceByteLimit, type SftpSettings, type SftpSource } from "@yomedia-app/shared";
import { SftpError } from "../application/service.js";

const writing = new Set<string>();

async function readBytes(client: Client, file: string) {
  const chunks: Buffer[] = [];
  let size = 0;
  const stream = client.createReadStream(file, { autoClose: true });
  const closed = once(stream, "close").catch(() => {});
  try {
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > sourceByteLimit) throw new SftpError(413, "SOURCE_SIZE");
      chunks.push(chunk);
    }
  } finally {
    await closed;
  }
  return Buffer.concat(chunks);
}

function decode(bytes: Buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw new SftpError(415, "SOURCE_INVALID");
  }
}

export async function accessSource(client: Client, settings: SftpSettings, path: string,
  resolve: (client: Client, root: string, path: string) => Promise<string>, update?: SftpSource): Promise<SftpSource> {
  const parent = posix.dirname(path);
  const dir = await resolve(client, settings.rootDirectory, parent);
  const file = posix.join(dir, posix.basename(path));
  const identity = JSON.stringify([settings.host, settings.port, settings.hostFingerprint, file]);
  const version = (bytes: Buffer) => createHash("sha256").update(identity).update(bytes).digest("hex");

  async function snapshot() {
    if (await client.exists(file) !== "-" || await client.realPath(file) !== file)
      throw new SftpError(403, "SOURCE_PATH");
    const stat = await client.stat(file);
    if (stat.size > sourceByteLimit) throw new SftpError(413, "SOURCE_SIZE");
    const bytes = await readBytes(client, file);
    if (bytes.length !== stat.size) throw new SftpError(409, "SOURCE_CHANGED");
    if (bytes.includes(0)) throw new SftpError(415, "SOURCE_INVALID");
    return { content: decode(bytes), version: version(bytes), mode: stat.mode & 0o777 };
  }

  if (!update) {
    const { content, version } = await snapshot();
    return { content, version };
  }
  if (writing.has(identity)) throw new SftpError(409, "SOURCE_CHANGED");
  writing.add(identity);
  const temporary = posix.join(dir, "." + randomUUID() + ".pending");
  let cleanup = false;
  try {
    const current = await snapshot();
    if (current.version !== update.version) throw new SftpError(409, "SOURCE_CHANGED");
    const bytes = Buffer.from(update.content);
    if (decode(bytes) !== update.content) throw new SftpError(415, "SOURCE_INVALID");
    cleanup = true;
    await client.put(bytes, temporary, { writeStreamOptions: { mode: 0o600 } });
    if (!(await readBytes(client, temporary)).equals(bytes)) throw new SftpError(502, "SOURCE_WRITE");
    await client.chmod(temporary, current.mode);
    await resolve(client, settings.rootDirectory, parent);
    const latest = await snapshot();
    if (latest.version !== update.version || latest.mode !== current.mode) throw new SftpError(409, "SOURCE_CHANGED");
    await client.posixRename(temporary, file);
    cleanup = false;
    return { content: update.content, version: version(bytes) };
  } catch (error) {
    if (error instanceof SftpError) throw error;
    throw new SftpError(502, "SOURCE_WRITE");
  } finally {
    if (cleanup) await client.delete(temporary, true).catch(() => {});
    writing.delete(identity);
  }
}
