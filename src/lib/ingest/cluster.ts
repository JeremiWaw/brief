import crypto from "node:crypto";
import { titleTokens, titlesSimilar } from "../text";

export type ClusterRef = { storyKey: string; tokens: Set<string> };

/**
 * Assigns a story key for a new headline: reuse the key of a conservatively similar recent headline,
 * otherwise mint a new one. The new headline is added to the pool so items in the same batch cluster too.
 */
export function assignStoryKey(title: string, pool: ClusterRef[]): string {
  const tokens = titleTokens(title);
  for (const ref of pool) {
    if (titlesSimilar(tokens, ref.tokens)) {
      pool.push({ storyKey: ref.storyKey, tokens });
      return ref.storyKey;
    }
  }
  const storyKey = crypto.randomUUID();
  pool.push({ storyKey, tokens });
  return storyKey;
}
