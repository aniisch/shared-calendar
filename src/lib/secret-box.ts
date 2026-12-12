import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Chiffrement des secrets stockés en base (jetons Google) : AES-256-GCM, clé
// dérivée (HKDF) du secret NextAuth. Changer AUTH_SECRET / NEXTAUTH_SECRET
// rend les jetons illisibles : il suffit alors de reconnecter Google.

function key(): Buffer {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET manquant");
  return Buffer.from(hkdfSync("sha256", secret, "calendrier-couple", "google-tokens-v1", 32));
}

/** Texte → "v1.<iv>.<tag>.<chiffré>" (base64url). */
export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function open(sealed: string): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Secret illisible");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
