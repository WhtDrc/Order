import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Kunci rahasia tiap toko (Midtrans, WhatsApp) disimpan terenkripsi AES-256-GCM.
// Ciphertext diikat ke tenant_id (AAD), jadi tidak bisa disalin ke toko lain.
// Kunci enkripsi ada di env SECRETS_ENCRYPTION_KEY (32 byte, base64):
//   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
function key(): Buffer {
  const raw = process.env.SECRETS_ENCRYPTION_KEY;
  if (!raw) throw new Error("Env SECRETS_ENCRYPTION_KEY belum diisi.");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("SECRETS_ENCRYPTION_KEY harus 32 byte (base64).");
  return k;
}

export function encryptSecret(plain: string, tenantId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(tenantId));
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(":");
}

export function decryptSecret(blob: string, tenantId: string): string {
  const [version, iv, tag, enc] = blob.split(":");
  if (version !== "v1" || !iv || !tag || !enc) throw new Error("Format rahasia tidak dikenal.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAAD(Buffer.from(tenantId));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
}
