import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for secrets stored in the database (Gmail refresh tokens).
 * Format: base64url(iv).base64url(authTag).base64url(ciphertext)
 * GCM authenticates the data, so a tampered or wrong-key value fails to decrypt
 * instead of returning garbage.
 */

const keyFrom = (secret: string) => createHash("sha256").update(`coldstart/secrets/v1:${secret}`).digest();
const b64 = (b: Buffer) => b.toString("base64url");

export function encrypt(plain: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [b64(iv), b64(cipher.getAuthTag()), b64(data)].join(".");
}

export function decrypt(blob: string, secret: string): string {
  const [iv, tag, data] = blob.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !data) throw new Error("Malformed encrypted value");
  const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
