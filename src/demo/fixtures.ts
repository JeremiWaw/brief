/**
 * PUBLIC DEMO FIXTURES — entirely fictional. Publications, companies, people and events below are invented
 * for the portfolio demo and must never be presented as real or current news. The demo is pinned to a fixed
 * fictional edition date so relative times never imply these stories are happening now.
 */
import type { Article, Category, Preferences, SourceHealth, WatchItem } from "@/lib/types";
import { CATEGORIES } from "@/lib/catalog";

export const DEMO_NOW = "2026-03-02T07:30:00.000Z";

export const demoCategories: Category[] = CATEGORIES.map((c) => ({ slug: c.slug, name: c.name }));

type S = { id: string; name: string; category: string; priority: number; lang: string; discovery?: boolean; subtopic?: string };
const sources: S[] = [
  { id: "s-ledger", name: "The Northern Ledger", category: "world", priority: 4, lang: "en" },
  { id: "s-atlas", name: "Atlas Wire", category: "world", priority: 3, lang: "en" },
  { id: "s-wisla", name: "Kurier Wiślany", category: "poland", priority: 4, lang: "pl" },
  { id: "s-circuit", name: "Circuit Weekly", category: "ai", priority: 4, lang: "en" },
  { id: "s-tensor", name: "Tensor Notes", category: "ai", priority: 3, lang: "en" },
  { id: "s-baltic", name: "Baltic Policy Review", category: "geopolitics", priority: 4, lang: "en" },
  { id: "s-seed", name: "Seedstage Journal", category: "business", priority: 3, lang: "en" },
  { id: "s-commit", name: "Commit Log Daily", category: "programming", priority: 3, lang: "en" },
  { id: "s-pixel", name: "Pixel Arcade", category: "gaming", priority: 3, lang: "en" },
  { id: "s-lift", name: "Lift Lab Notes", category: "health", priority: 3, lang: "en" },
  { id: "s-reel", name: "Reel Street", category: "culture", priority: 3, lang: "en" },
  { id: "s-arena", name: "Arena Sports Desk", category: "sports", priority: 3, lang: "en" },
  { id: "s-hoops", name: "Hoops Ledger", category: "sports", priority: 3, lang: "en", subtopic: "nba" },
  { id: "s-chord", name: "Chord & Verse", category: "music", priority: 3, lang: "en" },
];
const src = new Map(sources.map((s) => [s.id, s]));

const IMG = (n: number) => `/demo/img-${n}.svg`;

type F = [id: string, source: string, hoursBefore: number, title: string, snippet: string, image: number | null, story?: string];
const rows: F[] = [
  ["a1", "s-ledger", 1.2, "Coastal nations agree on shared storm-warning network", "Twelve coastal states signed a framework to pool radar and buoy data, aiming to cut warning times for severe storms by up to an hour.", 1, "storm"],
  ["a2", "s-atlas", 1.8, "Storm-warning network deal signed by twelve coastal states", "The agreement creates a common data exchange for weather radar; funding details will follow in the spring.", null, "storm"],
  ["a3", "s-ledger", 3.5, "Rail operators trial a single ticket across five capitals", "A six-month pilot lets travellers book one fare for connected routes, with refunds handled by a shared desk.", 2],
  ["a4", "s-atlas", 6, "Central bank keeps rates steady, signals patience", "Officials said inflation was easing in line with forecasts and that future moves would depend on wage data.", null],
  ["a5", "s-wisla", 0.8, "Nowa linia tramwajowa na Pradze otwarta dla pasażerów", "Pierwsze kursy wystartowały o świcie; przewoźnik zapowiada częstsze połączenia w godzinach szczytu od przyszłego tygodnia.", 3],
  ["a6", "s-wisla", 4, "Sejm rozpoczyna prace nad ustawą o cyfrowych urzędach", "Projekt zakłada, że większość spraw administracyjnych będzie można załatwić online do końca przyszłego roku.", null],
  ["a7", "s-wisla", 9, "Wisła: rekordowo niski stan wody w lutym", "Hydrolodzy apelują o oszczędzanie wody i zapowiadają dalsze pomiary w kolejnych tygodniach.", 4],
  ["a8", "s-circuit", 2, "Aurelia Labs releases an open model tuned for long documents", "The fictional lab says its new model handles 400-page reports and ships with an evaluation suite for citation accuracy.", 5, "aurelia"],
  ["a9", "s-tensor", 2.6, "Aurelia's long-document model: what the benchmarks show", "An early look at the published evaluations suggests strong recall but slower responses on very long inputs.", null, "aurelia"],
  ["a10", "s-circuit", 7, "Chipmaker Halcyon unveils low-power inference accelerator", "The card targets edge devices and claims a threefold efficiency gain over the previous generation.", 6],
  ["a11", "s-tensor", 12, "A practical guide to evaluating retrieval pipelines", "Five checks that catch most regressions before they reach users, with a template notebook.", null],
  ["a12", "s-baltic", 3, "Baltic energy ministers discuss a joint reserve for winter", "The proposal would pool gas storage capacity and coordinate emergency releases across the region.", 1],
  ["a13", "s-baltic", 15, "Analysis: what the new border infrastructure fund changes", "A closer look at the fund's eligibility rules and why smaller municipalities may benefit most.", null],
  ["a14", "s-seed", 5, "Warsaw fintech Mostek raises seed round for SME invoicing", "The fictional startup plans to hire twelve engineers and expand to two more markets this year.", 2],
  ["a15", "s-seed", 20, "Founders say remote-first hiring is here to stay, survey finds", "Two-thirds of surveyed early-stage teams plan to keep hiring across time zones.", null],
  ["a16", "s-commit", 2.2, "Version 5 of the Quill web framework drops legacy bundler", "The release focuses on faster cold starts and a smaller default bundle; migration guides are available.", 6],
  ["a17", "s-commit", 10, "Postmortem: how a config typo took down a build cache for six hours", "A candid write-up with timeline, detection gaps and the three fixes now in place.", null],
  ["a18", "s-pixel", 4.5, "Indie puzzle game 'Lanternfall' tops wishlist charts ahead of launch", "The two-person studio confirms a spring release and a demo at next month's festival.", 3],
  ["a19", "s-pixel", 18, "Review: 'Orbit Garden' is a calm, clever space-farming sim", "Gentle systems and a striking art style make up for a slow opening hour.", 4],
  ["a20", "s-lift", 6, "Study notes: rest intervals and strength gains, revisited", "A fictional summary of training research suggesting longer rests help heavy compound lifts.", null],
  ["a21", "s-lift", 30, "Video: three grip drills for climbers and lifters", "A short session of hangs and carries designed to build grip endurance safely.", 5],
  ["a22", "s-reel", 3.8, "Festival announces lineup with a focus on debut directors", "More than half of this year's competition films are first features.", 2],
  ["a23", "s-reel", 26, "Streaming series 'The Quiet Harbour' renewed for a second season", "Production is scheduled to begin in late summer.", null],
  ["a24", "s-hoops", 5, "Harbor City Hawks beat Northgate 104–98 for a sixth straight win", "A fictional late run sealed it; the Hawks now lead their conference by two games.", 6],
  ["a25", "s-arena", 8, "Riverside FC sign midfielder Tomas Vale on a three-year contract", "The fictional club confirmed the transfer after a medical on Sunday.", null],
  ["a27", "s-arena", 3, "Kowal retains lightweight title with third-round finish", "The fictional champion stopped her challenger in the main event of a sold-out MMA card.", 3],
  ["a28", "s-chord", 2.5, "Paper Lanterns announce second album 'Low Tide' and spring tour", "The fictional band shared a first single and twelve tour dates across Europe.", 4],
  ["a29", "s-chord", 9, "Mira Sol releases music video for 'Glasshouse'", "The fictional singer's new video was shot in a single take in an empty greenhouse.", null],
  ["a26", "s-atlas", 22, "Museum returns restored medieval maps to public display", "The maps had been in conservation for three years.", 1],
];

export const demoArticles: Article[] = rows.map(([id, sid, h, title, snippet, img, story]) => {
  const s = src.get(sid)!;
  const t = new Date(Date.parse(DEMO_NOW) - h * 3_600_000).toISOString();
  return {
    id, title, snippet, url: `https://example.com/brief-demo/${id}`, imageUrl: img ? IMG(img) : null, author: null,
    sourceId: s.id, sourceName: s.name, sourcePriority: s.priority, isDiscovery: !!s.discovery, category: s.category,
    language: s.lang, publishedAt: t, fetchedAt: t, sortAt: t, storyKey: story ?? id, feedback: null, subtopic: s.subtopic ?? null,
  };
});

export const demoWatchlist: WatchItem[] = [
  { id: "w1", name: "Aurelia Labs", kind: "company", terms: ["Aurelia"], exclusions: [], discoverySourceId: null, boost: false },
  { id: "w2", name: "Paper Lanterns", kind: "topic", terms: ["Paper Lanterns"], exclusions: [], discoverySourceId: null, boost: false },
  { id: "w3", name: "Warsaw", kind: "topic", terms: ["Warsaw"], exclusions: [], discoverySourceId: null, boost: true },
];

export const demoPrefs: Preferences = {
  theme: "system",
  viewMode: "grid",
  categoryInterest: { ai: 2 },
  categoryCooldowns: {},
  language: "en",
  onlyMyLanguage: false,
  lastSeenAt: DEMO_NOW,
  visitBaselineAt: new Date(Date.parse(DEMO_NOW) - 3 * 3_600_000).toISOString(),
};

export const demoSources: SourceHealth[] = [
  ...sources.map((s, i) => ({
    id: s.id, name: s.name, category: s.category, adapter: s.discovery ? "google_news" : "rss", feedUrl: null, siteUrl: null,
    status: "active" as const, statusNote: s.discovery ? "Demo discovery source (fictional)." : null, isDiscovery: !!s.discovery,
    enabled: true, priority: s.priority, cooldownMinutes: null,
    lastAttemptAt: new Date(Date.parse(DEMO_NOW) - 20 * 60_000).toISOString(),
    lastSuccessAt: i === 7 ? new Date(Date.parse(DEMO_NOW) - 26 * 3_600_000).toISOString() : new Date(Date.parse(DEMO_NOW) - 20 * 60_000).toISOString(),
    lastError: i === 7 ? "HTTP 503 (demo example of a failing source)" : null, consecutiveFailures: i === 7 ? 2 : 0,
    articleCount: demoArticleCount(s.id), language: s.lang, subtopic: s.subtopic ?? null,
  })),
  {
    id: "s-unsupported", name: "Example Paywalled Daily", category: "world", adapter: "unsupported", feedUrl: null, siteUrl: null,
    status: "unsupported", statusNote: "Demo example: no public feed, and Brief never bypasses logins or paywalls.", isDiscovery: false,
    enabled: false, priority: 3, cooldownMinutes: null, lastAttemptAt: null, lastSuccessAt: null, lastError: null, consecutiveFailures: 0,
    articleCount: 0, language: "en", subtopic: null,
  },
];

function demoArticleCount(id: string) {
  return rows.filter((r) => r[1] === id).length;
}
