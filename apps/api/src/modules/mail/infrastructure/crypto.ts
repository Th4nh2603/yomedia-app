import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";

export const randomToken = () => randomBytes(32).toString("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const challenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function seal(value: string, key: Buffer, context: string): Uint8Array<ArrayBuffer> {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(context));
  return Uint8Array.from(Buffer.concat([nonce, cipher.update(value, "utf8"), cipher.final(), cipher.getAuthTag()]));
}

export function unseal(value: Uint8Array, key: Buffer, context: string): string {
  const bytes = Buffer.from(value);
  if (bytes.length < 28) throw new Error("Invalid encrypted Mail data");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(bytes.subarray(-16));
  return Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString("utf8");
}

export function signCursor(payload: string, key: Buffer): string {
  const data = Buffer.from(payload).toString("base64url");
  const signature = createHmac("sha256", key).update(data).digest("base64url");
  return `${data}.${signature}`;
}

export function verifyCursor(cursor: string, key: Buffer): string {
  const [data, signature, extra] = cursor.split(".");
  if (!data || !signature || extra) throw new Error("Invalid cursor");
  const expected = createHmac("sha256", key).update(data).digest("base64url");
  if (signature.length !== expected.length || !Buffer.from(signature).equals(Buffer.from(expected))) throw new Error("Invalid cursor");
  return Buffer.from(data, "base64url").toString("utf8");
}
