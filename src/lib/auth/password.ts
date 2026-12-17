import crypto from "node:crypto";

const OWASP_SCRYPT_COST = 131072, SCRYPT_BLOCK_SIZE = 8, SCRYPT_PARALLELISM = 1, KEYLEN = 32;
const MAXMEM = 256 * 1024 * 1024;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, KEYLEN, { N: OWASP_SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELISM, maxmem: MAXMEM });
  return `scrypt:${OWASP_SCRYPT_COST}:${SCRYPT_BLOCK_SIZE}:${SCRYPT_PARALLELISM}:${salt.toString("base64url")}:${hash.toString("base64url")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.trim().split(stored.includes("$") ? "$" : ":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, saltB64, hashB64] = parts;
  const expected = Buffer.from(hashB64, "base64url");
  if (expected.length < 16) return false;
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
