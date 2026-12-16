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
};

export type BriefItem = {
  heading: string;
  text: string;
  articleIds: string[];
};

export type BriefSection = { category: string; categoryName: string; items: BriefItem[] };

export type DailyBrief = {
  mode: "ai" | "extractive";
  model: string | null;
  generatedAt: string;
  readingMinutes: number;
  intro: string;
  sections: BriefSection[];
  /** Articles referenced by the brief, keyed by id, for rendering citations. */
  evidence: Record<string, Pick<Article, "id" | "title" | "url" | "sourceName" | "language">>;
  note?: string;
  aiPending?: boolean;
};

export type Preferences = {
  theme: "system" | "light" | "dark";
  viewMode: "grid" | "list";
  categoryInterest: Record<string, number>;
  categoryCooldowns: Record<string, number>;
  priorityTopics: string[];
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
};
