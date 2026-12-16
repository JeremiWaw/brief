import crypto from "node:crypto";

// N = 2^17, r = 8, p = 1: OWASP's recommended scrypt work factor (~128 MiB per hash). Older hashes keep their own parameters.
const N = 131072, R = 8, P = 1, KEYLEN = 32;
const MAXMEM = 256 * 1024 * 1024;

/** Format: scrypt:N:r:p:saltB64url:hashB64url (no "$", which env loaders may expand). */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, KEYLEN, { N, r: R, p: P, maxmem: MAXMEM });
  return `scrypt:${N}:${R}:${P}:${salt.toString("base64url")}:${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.trim().split(stored.includes("$") ? "$" : ":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64url");
  if (expected.length < 16) return false;
  // Parameters come from the operator's env, but bound them anyway so a malformed value cannot exhaust memory.
  if (!/^\d+$/.test(n) || Number(n) < 16384 || Number(n) > 1_048_576 || Number(r) > 16 || Number(p) > 4) return false;
  let actual: Buffer;
  try {
    actual = crypto.scryptSync(password, Buffer.from(saltB64, "base64url"), expected.length, {
      N: Number(n), r: Number(r), p: Number(p), maxmem: MAXMEM * 4,
    });
  } catch {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function sha256(s: string): string {
  return crypto.createHash("sha256").update(s).digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}
