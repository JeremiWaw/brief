import type { Category, Edition, EditionSection, Story } from "../types";
import type { CategoryPool, Cluster } from "./select";
import { storyCap } from "./select";
import { dedupeStories, standaloneSentence, storyId, toLink, uniqueLinks } from "./story";

export type DailyEdition = { date: string; edition: Edition };

export type WeekPool = { category: string; cap: number; stories: Story[] };

function importanceOf(c: Cluster): Story["importance"] {
  if (c.sources >= 3) return 3;
  return c.sources === 2 || c.followed.length ? 2 : 1;
}

export function clusterStory(c: Cluster): Story {
  const links = uniqueLinks(c.articles.map(toLink));
  return {
    id: storyId(links),
    headline: c.lead.title,
    summary: standaloneSentence(c.lead),
    importance: importanceOf(c),
    followed: c.followed,
    links,
    takes: [],
  };
}

export function extractiveDay(pools: CategoryPool[]): EditionSection[] {
  return pools.map((p) => ({ category: p.category, stories: p.clusters.slice(0, p.cap).map(clusterStory) }));
}

export function weekPool(dailies: DailyEdition[], categories: Category[], interest: Record<string, number>): WeekPool[] {
  const byDate = [...dailies].sort((a, b) => b.date.localeCompare(a.date));
  return categories
    .filter((c) => (interest[c.slug] ?? 1) > 0)
    .map((c) => {
      const stories = byDate
        .flatMap((d) => d.edition.sections.filter((s) => s.category === c.slug).flatMap((s) => s.stories))
        .map((story, order) => ({ story, order }))
        .sort((a, b) => b.story.importance - a.story.importance || Number(b.story.followed.length > 0) - Number(a.story.followed.length > 0) || a.order - b.order)
        .map((x) => x.story);
      return { category: c.slug, cap: storyCap("week", interest[c.slug] ?? 1), stories: dedupeStories(stories, new Set()) };
    })
    .filter((p) => p.stories.length > 0);
}

export function extractiveWeek(pools: WeekPool[]): EditionSection[] {
  return pools.map((p) => ({ category: p.category, stories: p.stories.slice(0, p.cap) }));
}
