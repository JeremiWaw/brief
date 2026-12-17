import { EditionView } from "@/components/edition-view";
import { requireUser } from "@/lib/auth/session";
import { getEdition } from "@/lib/edition";
import { getCategories, touchVisit } from "@/lib/repo";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { todayHeading } from "@/lib/format";
import { tr } from "@/lib/i18n";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.today };
}

export default async function TodayPage() {
  const user = await requireUser();
  const lang = (await getOwnerPrefs(user.id)).language;
  const now = new Date();
  const [edition, categories] = await Promise.all([getEdition(user.id, now, { period: "day", lang }), getCategories(lang), touchVisit(user.id)]);
  const h = todayHeading(now.toISOString(), lang);
  return <EditionView edition={edition} categories={categories} lang={lang} kicker={`${h.weekday}, ${h.date}`} title={h.greeting} intro={tr(lang).edition.dayIntro} />;
}
