/**
 * Session cookie name. In production the `__Host-` prefix makes browsers reject the cookie unless it is Secure, host-only
 * (no Domain) and Path=/, so it cannot be set or shadowed by another subdomain. Shared with proxy.ts (no server-only imports).
 */
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-brief_session" : "brief_session";
