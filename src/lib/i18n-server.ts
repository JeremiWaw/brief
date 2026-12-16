import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSession } from "./auth/session";
import { getPreferences } from "./repo";
import { DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from "./i18n";

/** Per-request preferences for the signed-in owner (deduplicated across layout, page and metadata). */
export const getOwnerPrefs = cache(async (ownerId: string) => getPreferences(ownerId));

/** Reader's language: the owner's saved preference, else the language cookie (login page), else Polish. */
export const currentLang = cache(async (): Promise<Lang> => {
  const user = await getSession();
  if (user) return (await getOwnerPrefs(user.id)).language;
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(c) ? c : DEFAULT_LANG;
});
