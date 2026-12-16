import { SearchView } from "@/components/search-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources, localize, searchArticles, storedArticleCount } from "@/lib/repo";
import { aiConfigured } from "@/lib/ai/provider";
import { needsTranslation } from "@/lib/ai/translate";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.search };
}

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const user = await requireUser();
  const sp = await searchParams;
  const prefs = await getOwnerPrefs(user.id);
  const lang = prefs.language;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 200) : "";
  const [categories, sources] = await Promise.all([getCategories(lang), listSources(user.id)]);
  const category = categories.find((c) => c.slug === sp.category)?.slug;
  const source = sources.find((s) => s.id === sp.source)?.id;
  const res = q.trim() ? await searchArticles(user.id, q, { category, sourceId: source, onlyLang: prefs.onlyMyLanguage ? lang : null }) : null;
  const searched = res?.searched ?? (await storedArticleCount(user.id));
  const results = res ? await localize(user.id, res.articles, lang) : null;
  const translate = aiConfigured() && results ? results.filter((a) => needsTranslation(a, lang)).slice(0, 40).map((a) => a.id) : [];
  return (
    <SearchView q={q} category={category} source={source} categories={categories}
      sources={sources.filter((s) => s.status === "active").map((s) => ({ id: s.id, name: s.name }))}
      results={results} searched={searched} now={new Date().toISOString()} base="" lang={lang} translate={translate} />
  );
}
