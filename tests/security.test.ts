import { describe, expect, it } from "vitest";
import { isPublicAddress } from "@/lib/net/ip";
import { assertSafeUrl, safeFetch } from "@/lib/net/safe-fetch";
import { parseFeed } from "@/lib/feeds/parse";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("SSRF guards", () => {
  it.each(["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fc00::1", "::ffff:127.0.0.1", "224.0.0.1"])(
    "blocks %s", (ip) => expect(isPublicAddress(ip)).toBe(false),
  );
  it("allows public addresses", () => {
    expect(isPublicAddress("93.184.216.34")).toBe(true);
    expect(isPublicAddress("2606:4700::1111")).toBe(true);
  });
  it.each(["file:///etc/passwd", "ftp://example.com", "http://localhost/", "http://127.0.0.1/", "http://[::1]/", "http://0x7f000001/", "http://2130706433/", "http://user:pw@example.com/", "http://example.com:22/", "http://metadata.internal/"])(
    "rejects %s", (u) => expect(() => assertSafeUrl(u)).toThrow(),
  );
  it("blocks DNS names that resolve to loopback at connect time", async () => {
    await expect(safeFetch("http://localtest.me/", { timeoutMs: 5000 })).rejects.toThrow();
  });
});

describe("feed parsing safety", () => {
  it("refuses XML entity declarations (billion laughs)", async () => {
    const xml = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;">]><rss><channel><item><title>&lol2;</title></item></channel></rss>`;
    await expect(parseFeed(xml, "https://example.com/")).rejects.toThrow(/entities/);
  });
  it("drops javascript: links and non-https images, strips HTML", async () => {
    const xml = `<rss version="2.0"><channel><title>T</title>
      <item><title>Bad</title><link>javascript:alert(1)</link></item>
      <item><title><![CDATA[<b>Good</b> story]]></title><link>https://ex.com/a?utm_source=rss</link>
        <description><![CDATA[<p>Hello <script>x()</script>world, this is a longer snippet here.</p><img src="http://insecure/img.jpg">]]></description></item>
    </channel></rss>`;
    const f = await parseFeed(xml, "https://ex.com/");
    expect(f.items).toHaveLength(1);
    expect(f.items[0].title).toBe("Good story");
    expect(f.items[0].canonicalUrl).toBe("https://ex.com/a");
    expect(f.items[0].snippet).not.toMatch(/<|script/);
    expect(f.items[0].imageUrl).toBeNull();
  });
  it("parses Atom with media thumbnails", async () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/"><title>YT</title>
      <entry><id>yt:1</id><title>Video</title><link rel="alternate" href="https://www.youtube.com/watch?v=1"/><published>2026-12-01T10:00:00Z</published>
      <media:group><media:thumbnail url="https://i.ytimg.com/vi/1/hq.jpg"/></media:group></entry></feed>`;
    const f = await parseFeed(xml, "https://www.youtube.com/");
    expect(f.items[0].imageUrl).toBe("https://i.ytimg.com/vi/1/hq.jpg");
    expect(f.items[0].externalId).toBe("yt:1");
  });
  it("rejects HTML pages", async () => {
    await expect(parseFeed("<!doctype html><html><body>hi</body></html>", "https://x.com/")).rejects.toThrow(/not an RSS/);
  });
});

describe("password hashing", () => {
  it("verifies correct and rejects wrong passwords; hash has no $", () => {
    const h = hashPassword("correct horse battery staple");
    expect(h).not.toContain("$");
    expect(verifyPassword("correct horse battery staple", h)).toBe(true);
    expect(verifyPassword("wrong", h)).toBe(false);
    expect(verifyPassword("x", "garbage")).toBe(false);
    expect(h.startsWith("scrypt:131072:8:1:")).toBe(true);
  });
  it("still verifies hashes made with the previous work factor and rejects absurd parameters", async () => {
    const crypto = await import("node:crypto");
    const salt = crypto.randomBytes(16);
    const old = `scrypt:16384:8:1:${salt.toString("base64url")}:${crypto.scryptSync("pw-old-format-123", salt, 32, { N: 16384, r: 8, p: 1 }).toString("base64url")}`;
    expect(verifyPassword("pw-old-format-123", old)).toBe(true);
    expect(verifyPassword("pw-old-format-123", old.replace("scrypt:16384", "scrypt:1073741824"))).toBe(false);
    expect(verifyPassword("pw-old-format-123", old.replace("scrypt:16384", "scrypt:1024"))).toBe(false);
  });
});
