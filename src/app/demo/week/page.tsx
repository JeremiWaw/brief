import { EditionView } from "@/components/edition-view";
import { WeekTabs } from "@/components/week-tabs";
import { demoCategories, demoWeeks } from "@/demo/fixtures";
import { rangeLabel } from "@/lib/format";
import { tr } from "@/lib/i18n";

export const metadata = { title: "Week" };

export default async function DemoWeek({ searchParams }: PageProps<"/demo/week">) {
  const week = (await searchParams).w === "previous" ? "previous" : "current";
  const edition = demoWeeks[week];
  const t = tr("en").week;
  return (
    <EditionView
      edition={edition}
      categories={demoCategories}
      lang="en"
      kicker={rangeLabel(edition.rangeStart, edition.rangeEnd, "en")}
      title={t.title}
      intro={t.intro}
      nav={<WeekTabs base="/demo" current={week} lang="en" />}
      demo
    />
  );
}
