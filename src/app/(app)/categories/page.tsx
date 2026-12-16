import { CategoriesView } from "@/components/categories-view";
import { requireUser } from "@/lib/auth/session";
import { query } from "@/lib/db";
import { getCategories } from "@/lib/repo";
import { currentLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.categories };
}

export default async function CategoriesPage() {
  const user = await requireUser();
  const lang = await currentLang();
  const [categories, counts] = await Promise.all([
    getCategories(lang),
    query<{ category_slug: string; n: number; recent: number }>(
      `select category_slug, count(*)::int n, count(*) filter (where sort_at > now() - interval '24 hours')::int recent
       from articles where owner_id = $1 group by category_slug`,
      [user.id],
    ),
  ]);
  const map = Object.fromEntries(counts.map((c) => [c.category_slug, { total: c.n, recent: c.recent }]));
  return <CategoriesView categories={categories} counts={map} base="" lang={lang} />;
}
