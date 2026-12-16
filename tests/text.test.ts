import { describe, expect, it } from "vitest";
import { canonicalizeUrl, cleanSnippet, htmlToText, normalizeForSearch, safeHref, titleTokens, titlesSimilar } from "@/lib/text";

describe("htmlToText", () => {
  it("strips tags, scripts and decodes entities", () => {
    expect(htmlToText(`<p>Hello <b>world</b> &amp; friends<script>alert(1)</script></p>`)).toBe("Hello world & friends");
  });
  it("handles double-escaped markup without leaking tags", () => {
    expect(htmlToText("&lt;img src=x onerror=alert(1)&gt;Text")).toBe("Text");
  });
  it("truncates on a word boundary", () => {
    const out = htmlToText("word ".repeat(300), 50);
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("canonicalizeUrl", () => {
  it("removes tracking params, fragments, www and trailing slash", () => {
    expect(canonicalizeUrl("http://www.Example.com/a/b/?utm_source=x&id=2&fbclid=y#frag")).toBe("https://example.com/a/b?id=2");
  });
  it("rejects non-http schemes", () => {
    expect(canonicalizeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("safeHref", () => {
  it("allows only http(s)", () => {
    expect(safeHref("javascript:alert(1)")).toBeNull();
    expect(safeHref("data:text/html,x")).toBeNull();
    expect(safeHref("https://ok.example/x")).toBe("https://ok.example/x");
  });
});

describe("normalizeForSearch", () => {
  it("folds Polish diacritics", () => {
    expect(normalizeForSearch("Łódź Żółć")).toBe("lodz zolc");
  });
});

describe("near-duplicate titles", () => {
  it("matches reworded coverage of the same story", () => {
    expect(titlesSimilar(titleTokens("Anthropic launches reseller program for Claude AI in S. Korea, Japan"), titleTokens("Anthropic launches reseller program for Claude AI in Korea, Japan"))).toBe(true);
  });
  it("does not match different stories that share a name", () => {
    expect(titlesSimilar(titleTokens("Trump signs executive order on tariffs"), titleTokens("Trump attends football match in Miami"))).toBe(false);
  });
});

describe("cleanSnippet", () => {
  it("drops trivial snippets and newsletter plugs", () => {
    expect(cleanSnippet("Comments")).toBe("");
    expect(cleanSnippet("Prosecutors said banks refused service Sign up for the Breaking News US email Also today the court")).not.toMatch(/Sign up/);
  });
});
