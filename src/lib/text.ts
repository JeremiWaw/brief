const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "„", laquo: "«", raquo: "»",
  bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", euro: "€", oacute: "ó", eacute: "é",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff) return "";
      try {
        return String.fromCodePoint(n);
      } catch {
        return "";
      }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Converts untrusted HTML into plain text. Output is always rendered as text (React-escaped), never as HTML. */
export function htmlToText(html: string | undefined | null, maxLen = 600): string {
  if (!html) return "";
  let s = String(html)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<(script|style|noscript|iframe|svg|template)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|h\d)>/gi, " ")
    .replace(/<[^>]*>/g, " ");
  s = decodeEntities(s);
  // Decode once more for double-escaped feeds, then drop any tags that surfaced.
  if (/&[a-z#0-9]+;/i.test(s)) s = decodeEntities(s);
  s = s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (s.length > maxLen) {
    const cut = s.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(" ");
    s = (lastSpace > maxLen * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "") + "…";
  }
  return s;
}

/** Lowercase, strip diacritics (incl. Polish ł), collapse whitespace. Used for search and matching. */
export function normalizeForSearch(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|dclid|mc_cid|mc_eid|igshid|ref|ref_src|cmpid|ncid|ocid|__twitter_impression|_hsenc|_hsmi|at_medium|at_campaign|CMP|src|rss|feed|guccounter)$/i;

/** Canonicalizes an article URL for dedup: https, lowercase host without www, no tracking params or fragment. */
export function canonicalizeUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  u.protocol = "https:";
  u.hash = "";
  u.username = "";
  u.password = "";
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
  if (u.port === "443" || u.port === "80") u.port = "";
  const keep = [...u.searchParams.entries()].filter(([k]) => !TRACKING_PARAMS.test(k));
  keep.sort(([a], [b]) => a.localeCompare(b));
  u.search = keep.length ? "?" + new URLSearchParams(keep).toString() : "";
  let path = u.pathname.replace(/\/{2,}/g, "/");
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  u.pathname = path;
  return u.toString();
}

/** Only allow http(s) links to be rendered. */
export function safeHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const STOPWORDS = new Set(
  (
    "the a an and or of to in on for with at by from as is are was were be been it its this that these those into over after before about " +
    "new says say said will would could can how why what who when where vs via amid up out more than his her their our your not no " +
    "i w z na do o od po za się sie jest to nie jak co ze dla przez oraz czy ale już juz tak też tez"
  ).split(" "),
);

export function titleTokens(title: string): Set<string> {
  return new Set(
    normalizeForSearch(title)
      .split(" ")
      .map((t) => t.replace(/^[.-]+|[.-]+$/g, ""))
      .filter((t) => t.length > 1 && !STOPWORDS.has(t)),
  );
}

/** Conservative near-duplicate test for headlines (Jaccard over content tokens). */
export function titlesSimilar(a: Set<string>, b: Set<string>, threshold = 0.6): boolean {
  if (a.size < 3 || b.size < 3) return false;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter++;
  const union = a.size + b.size - inter;
  return union > 0 && inter / union >= threshold;
}

export function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

export function firstSentence(s: string, max = 220): string {
  const m = /^(.{40,}?[.!?])(\s|$)/.exec(s);
  const out = m ? m[1] : s;
  return out.length > max ? htmlToText(out, max) : out;
}

/** Drops boilerplate (newsletter plugs, "Comments" links, "The post … appeared first on …"). */
export function cleanSnippet(s: string): string {
  const out = s
    .replace(/\s*Sign up (for|to) [^.]{0,80}?(email|newsletter)\b/gi, ". ")
    .replace(/\s*The post .{0,300} appeared first on .{0,120}$/i, "")
    .replace(/\s*(Continue reading|Read more|Czytaj więcej|Więcej)\.{0,3}…?\s*$/i, "")
    .replace(/\.\s*\./g, ".")
    .trim();
  return out.split(/\s+/).length <= 3 ? "" : out;
}

const POLISH_CHARS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const POLISH_WORDS = /(^|\s)(i|w|z|na|się|nie|do|jest|dla|po|że|od|przez|jak)(\s|$)/i;

/** Rough language guess for feeds without <language>: Polish if most titles look Polish, else English. */
export function guessLanguage(titles: string[]): "pl" | "en" | null {
  const sample = titles.filter(Boolean).slice(0, 20);
  if (!sample.length) return null;
  const pl = sample.filter((t) => POLISH_CHARS.test(t) || POLISH_WORDS.test(t)).length;
  return pl / sample.length >= 0.4 ? "pl" : "en";
}
