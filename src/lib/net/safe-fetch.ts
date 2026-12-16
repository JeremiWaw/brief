import dns from "node:dns";
import net from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { isPublicAddress } from "./ip";

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export class FetchLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FetchLimitError";
  }
}

const USER_AGENT =
  "BriefReader/1.0 (personal RSS reader; +https://github.com/) feed-fetcher";

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void;

/**
 * DNS lookup that rejects non-public addresses. Used at socket connect time so that
 * the IP actually connected to is the IP that was validated (prevents DNS rebinding).
 */
function guardedLookup(hostname: string, options: dns.LookupOptions, cb: LookupCb) {
  dns.lookup(hostname, { ...options, all: true, order: "ipv4first" }, (err, addresses) => {
    if (err) return cb(err, []);
    const list = addresses as dns.LookupAddress[];
    const safe = list.filter((a) => isPublicAddress(a.address));
    if (safe.length === 0 || safe.length !== list.length) {
      const e = new UnsafeUrlError(`Blocked non-public address for ${hostname}`) as NodeJS.ErrnoException;
      e.code = "EBLOCKED";
      return cb(e, []);
    }
    if (options.all) return cb(null, safe);
    return cb(null, safe[0].address, safe[0].family);
  });
}

let agent: Agent | null = null;
function getAgent() {
  if (!agent) {
    agent = new Agent({
      connect: { lookup: guardedLookup as never, timeout: 8_000, autoSelectFamily: true, autoSelectFamilyAttemptTimeout: 300 },
      headersTimeout: 10_000,
      bodyTimeout: 10_000,
      maxRedirections: 0,
    } as ConstructorParameters<typeof Agent>[0]);
  }
  return agent;
}

/** Validates scheme, credentials, port and literal-IP hosts. DNS names are validated at connect time. */
export function assertSafeUrl(raw: string | URL): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new UnsafeUrlError("Only http(s) URLs are allowed");
  if (url.username || url.password) throw new UnsafeUrlError("URLs with credentials are not allowed");
  if (url.port && !["80", "443", "8080", "8443"].includes(url.port)) throw new UnsafeUrlError("Port not allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (!isPublicAddress(host)) throw new UnsafeUrlError("Blocked non-public address");
  } else {
    const lower = host.toLowerCase();
    if (lower === "localhost" || lower.endsWith(".localhost") || lower.endsWith(".local") || lower.endsWith(".internal") || !lower.includes(".")) {
      throw new UnsafeUrlError("Blocked internal hostname");
    }
  }
  return url;
}

export type SafeFetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  headers?: Record<string, string>;
  accept?: string;
};

export type SafeFetchResult = {
  status: number;
  url: string; // final URL after redirects
  headers: Headers;
  body: string;
  notModified: boolean;
};

/**
 * Fetches an untrusted URL with: scheme/host validation, per-hop redirect validation,
 * connect-time IP validation, overall timeout, and a response size cap.
 */
export async function safeFetch(rawUrl: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxBytes = opts.maxBytes ?? 3 * 1024 * 1024;
  const maxRedirects = opts.maxRedirects ?? 5;
  const signal = AbortSignal.timeout(timeoutMs);

  let current = assertSafeUrl(rawUrl);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await undiciFetch(current, {
      dispatcher: getAgent(),
      redirect: "manual",
      signal,
      headers: {
        "user-agent": USER_AGENT,
        accept: opts.accept ?? "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, text/html;q=0.8, */*;q=0.5",
        "accept-language": "en,pl;q=0.8,*;q=0.5",
        ...(opts.headers ?? {}),
      },
    });

    if (res.status >= 300 && res.status < 400 && res.status !== 304) {
      const loc = res.headers.get("location");
      await res.body?.cancel();
      if (!loc) throw new Error(`Redirect without location (${res.status})`);
      current = assertSafeUrl(new URL(loc, current));
      continue;
    }

    if (res.status === 304) {
      await res.body?.cancel();
      return { status: 304, url: current.toString(), headers: res.headers as unknown as Headers, body: "", notModified: true };
    }

    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > maxBytes) {
      await res.body?.cancel();
      throw new FetchLimitError(`Response too large (${declared} bytes)`);
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    if (res.body) {
      const reader = res.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new FetchLimitError(`Response exceeded ${maxBytes} bytes`);
        }
        chunks.push(value);
      }
    }
    const buf = Buffer.concat(chunks);
    return {
      status: res.status,
      url: current.toString(),
      headers: res.headers as unknown as Headers,
      body: decodeBody(buf, res.headers.get("content-type")),
      notModified: false,
    };
  }
  throw new FetchLimitError("Too many redirects");
}

function decodeBody(buf: Buffer, contentType: string | null): string {
  let charset = /charset=([^;]+)/i.exec(contentType ?? "")?.[1]?.trim().toLowerCase();
  if (!charset) {
    const head = buf.subarray(0, 1024).toString("latin1");
    charset = /encoding=["']([^"']+)["']/i.exec(head)?.[1]?.toLowerCase() ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1]?.toLowerCase();
  }
  try {
    return new TextDecoder(charset || "utf-8").decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}
