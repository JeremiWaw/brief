import { EditionView } from "@/components/edition-view";
import { WeekTabs } from "@/components/week-tabs";
import { requireUser } from "@/lib/auth/session";
import { getEdition } from "@/lib/edition";
import { getCategories } from "@/lib/repo";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { rangeLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";
import type { WeekChoice } from "@/lib/types";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.week };
}

export default async function WeekPage({ searchParams }: PageProps<"/week">) {
  const user = await requireUser();
  const lang = (await getOwnerPrefs(user.id)).language;
  const week: WeekChoice = (await searchParams).w === "previous" ? "previous" : "current";
  const [edition, categories] = await Promise.all([getEdition(user.id, new Date(), { period: "week", lang, week }), getCategories(lang)]);
  const t = tr(lang).week;
  return (
    <EditionView
      edition={edition}
      categories={categories}
      lang={lang}
      kicker={rangeLabel(edition.rangeStart, edition.rangeEnd, lang)}
      title={t.title}
      intro={t.intro}
      nav={<WeekTabs base="" current={week} lang={lang} />}
      week={week}
    />
  );
}
