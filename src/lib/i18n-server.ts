import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { getSession } from "./auth/session";
import { getPreferences } from "./repo";
import { DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from "./i18n";

export const getOwnerPrefs = cache(async (ownerId: string) => getPreferences(ownerId));

export const currentLang = cache(async (): Promise<Lang> => {
  const user = await getSession();
  if (user) return (await getOwnerPrefs(user.id)).language;
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(c) ? c : DEFAULT_LANG;
});
