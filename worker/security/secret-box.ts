import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const MARK = "v1.";
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Locks text with the server's key. `owner` names where it is kept, so a copy elsewhere does not open. */
export const seal = (key: Uint8Array, owner: string, text: string): string => {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(owner));
  const locked = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return MARK + Buffer.concat([iv, cipher.getAuthTag(), locked]).toString("base64");
};

/** Throws when the text was changed, moved or locked with another key. */
export const unseal = (key: Uint8Array, owner: string, sealed: string): string => {
  const bytes = Buffer.from(sealed.slice(MARK.length), "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES });
  decipher.setAAD(Buffer.from(owner));
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
};

/** Saved values are JSON, which never starts like this. */
export const isSealed = (value: string): boolean => value.startsWith(MARK);

let loading: Promise<Uint8Array> | null = null;

/** The key from Cloudflare Secrets Store, read once for all students this process serves. */
export const loadLoginKey = (secret: { get(): Promise<string> }): Promise<Uint8Array> => {
  loading ??= secret.get().then((text) => {
    const key = Buffer.from(text, "base64");
    if (key.byteLength !== 32) throw new Error("LOGIN_KEY must be 32 bytes in base64.");
    return key;
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
};
