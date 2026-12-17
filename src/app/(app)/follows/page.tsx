import { FollowsView } from "@/components/follows-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources, listWatchlist } from "@/lib/repo";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { deleteFollow, saveFollow } from "../actions";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.follows };
}

export default async function FollowsPage() {
  const user = await requireUser();
  const lang = (await getOwnerPrefs(user.id)).language;
  const [follows, sources, categories] = await Promise.all([listWatchlist(user.id), listSources(user.id), getCategories(lang)]);
  return <FollowsView follows={follows} sources={sources} categories={categories} lang={lang} actions={{ save: saveFollow, remove: deleteFollow }} />;
}
