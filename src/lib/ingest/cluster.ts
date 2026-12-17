import crypto from "node:crypto";
import { titleTokens, titlesSimilar } from "../text";

export type ClusterRef = { storyKey: string; tokens: Set<string> };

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
