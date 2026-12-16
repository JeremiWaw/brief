import { CategoriesView } from "@/components/categories-view";
import { DEMO_NOW, demoArticles, demoCategories } from "@/demo/fixtures";

export const metadata = { title: "Categories" };

export default function DemoCategories() {
  const counts: Record<string, { total: number; recent: number }> = {};
  for (const a of demoArticles) {
    const c = (counts[a.category] ??= { total: 0, recent: 0 });
    c.total++;
    if (Date.parse(DEMO_NOW) - Date.parse(a.sortAt) < 86_400_000) c.recent++;
  }
  return <CategoriesView categories={demoCategories} counts={counts} base="/demo" lang="en" />;
}
