import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Cookie name and token version. Changing the version invalidates old sessions. */
export const ADMIN_COOKIE = "barlamane_admin";
const TOKEN_VERSION = "v1";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The admin password is read only from the process environment. If it is absent,
 * the admin console stays disabled (fail closed).
 */
export function getAdminSecret(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length > 0 ? value : null;
}

export function adminEnabled(): boolean {
  return getAdminSecret() !== null;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Constant-time comparison even when the two strings have different lengths. */
export function checkAdminPassword(candidate: string): boolean {
  const secret = getAdminSecret();
  if (!secret || typeof candidate !== "string") return false;
  return timingSafeEqual(digest(candidate), digest(secret));
}

function sign(payload: string): string {
  const secret = getAdminSecret();
  if (!secret) throw new Error("ADMIN_PASSWORD is not configured");
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/** Creates a signed, expiring token. The password itself is never stored in the cookie. */
export function createAdminToken(now = Date.now()): string {
  const payload = `${TOKEN_VERSION}.${now}.${now + SESSION_MS}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminToken(token: string | null | undefined, now = Date.now()): boolean {
  if (!token || !getAdminSecret()) return false;
  const parts = token.split(".");
  if (parts.length !== 4) return false;
  const [version, issuedAt, expiresAt, signature] = parts;
  if (version !== TOKEN_VERSION) return false;
  const issued = Number(issuedAt);
  const expires = Number(expiresAt);
  if (!Number.isSafeInteger(issued) || !Number.isSafeInteger(expires)) return false;
  if (issued > now || now >= expires) return false;
  const expected = sign(`${version}.${issuedAt}.${expiresAt}`);
  const actualBytes = Buffer.from(signature, "hex");
  const expectedBytes = Buffer.from(expected, "hex");
  return (
    actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes)
  );
}

/** Reads one cookie from a raw Cookie header without a framework dependency. */
export function readCookieValue(header: string | null | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}
