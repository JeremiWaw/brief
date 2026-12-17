import type { Lang } from "./i18n";

export type Article = {
  id: string;
  title: string;
  snippet: string;
  url: string;
  sourceId: string;
  sourceName: string;
  sourcePriority: number;
  sourceRole: SourceRole;
  perspective: string | null;
  category: string;
  language: string | null;
  sortAt: string;
  storyKey: string;
};

export type SourceRole = "news" | "commentary";

export type Category = { slug: string; name: string };

export type WatchItem = {
  id: string;
  name: string;
  terms: string[];
  exclusions: string[];
  discoverySourceId: string | null;
};

export type Period = "day" | "week";
export type WeekChoice = "current" | "previous";

export type SourceLink = { title: string; url: string; source: string };

export type Take = { perspective: string; text: string; links: SourceLink[] };

export type Story = {
  id: string;
  headline: string;
  summary: string;
  importance: 1 | 2 | 3;
  followed: string[];
  links: SourceLink[];
  takes: Take[];
};

export type EditionSection = { category: string; stories: Story[] };

export type EditionNote = "noAi" | "aiFailed" | "partial" | "short" | "gaps" | "inProgress";

export type Edition = {
  period: Period;
  language: Lang;
  mode: "ai" | "extractive";
  model: string | null;
  generatedAt: string;
  rangeStart: string;
  rangeEnd: string;
  overview: string | null;
  sections: EditionSection[];
  gaps: string[];
  readingMinutes: number;
  notes: EditionNote[];
  pending: boolean;
};

export type Preferences = {
  theme: "system" | "light" | "dark";
  language: Lang;
  categoryInterest: Record<string, number>;
  categoryCooldowns: Record<string, number>;
  commentary: Record<string, boolean>;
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
  role: SourceRole;
  perspective: string | null;
  cooldownMinutes: number | null;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  articleCount: number;
  language: string | null;
};
