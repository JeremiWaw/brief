export type Article = {
  id: string;
  title: string;
  snippet: string;
  url: string;
  imageUrl: string | null;
  author: string | null;
  sourceId: string;
  sourceName: string;
  sourcePriority: number;
  isDiscovery: boolean;
  category: string;
  language: string | null;
  publishedAt: string | null; // ISO
  fetchedAt: string; // ISO
  sortAt: string; // ISO
  storyKey: string;
  feedback?: -1 | 1 | null;
  /** Sub-topic from the source (e.g. sports → nba); keyword detection fills the gap at render time. */
  subtopic?: string | null;
  /** Set when title/snippet were replaced by a cached AI translation into the reader's language. */
  originalTitle?: string;
  translatedFrom?: string;
};

export type RankedStory = Article & {
  score: number;
  /** Other sources covering the same story (near-duplicate headlines). */
  related: Pick<Article, "id" | "title" | "url" | "sourceName">[];
  matchedWatch: string[];
};

export type Category = { slug: string; name: string };

export type WatchItem = {
  id: string;
  name: string;
  kind: "topic" | "company" | "product" | "event";
  terms: string[];
  exclusions: string[];
  discoverySourceId: string | null;
  /** Boosted watches also raise matching stories in rankings (formerly "priority topics"). */
  boost: boolean;
};

export type RecapPeriod = "day" | "week";

export type RecapLine = {
  /** Line type key from topics.ts (e.g. result, transfer, release). */
  type: string;
  subtopic: string | null;
  text: string;
  articleIds: string[];
  /** Extractive lines quote a headline; true when that headline is an AI translation. */
  translated?: boolean;
};

export type RecapSection = { category: string; lines: RecapLine[]; mode: "ai" | "extractive" };

export type Recap = {
  period: RecapPeriod;
  language: "pl" | "en";
  mode: "ai" | "extractive" | "mixed";
  model: string | null;
  generatedAt: string;
  rangeStart: string;
  rangeEnd: string;
  /** Weekly only: the single biggest development. */
  lead: { text: string; articleIds: string[] } | null;
  sections: RecapSection[];
  /** Articles referenced by the recap, keyed by id, for rendering citations. */
  evidence: Record<string, Pick<Article, "id" | "title" | "url" | "sourceName" | "language">>;
  /** Days (YYYY-MM-DD, Europe/Warsaw) in the range with no fetched stories at all. */
  gaps: string[];
  readingMinutes: number;
  /** Note codes rendered in the reader's language: short | ai | noAi | aiFailed | partial. */
  notes: string[];
  aiPending?: boolean;
};

export type Preferences = {
  theme: "system" | "light" | "dark";
  viewMode: "grid" | "list";
  categoryInterest: Record<string, number>;
  categoryCooldowns: Record<string, number>;
  language: "pl" | "en";
  onlyMyLanguage: boolean;
  lastSeenAt: string | null;
  visitBaselineAt: string | null;
};

export type SourceHealth = {
  id: string;
  name: string;
  category: string;
  adapter: string;
  feedUrl: string | null;
  siteUrl: string | null;
  status: "active" | "unsupported" | "needs_config";
  statusNote: string | null;
  isDiscovery: boolean;
  enabled: boolean;
  priority: number;
  cooldownMinutes: number | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  articleCount: number;
  language: string | null;
  subtopic: string | null;
};
