import { EditionView } from "@/components/edition-view";
import { DEMO_NOW, demoCategories, demoDay } from "@/demo/fixtures";
import { todayHeading } from "@/lib/format";
import { tr } from "@/lib/i18n";

export const metadata = { title: "Today" };

export default function DemoToday() {
  const h = todayHeading(DEMO_NOW, "en");
  return <EditionView edition={demoDay} categories={demoCategories} lang="en" kicker={`${h.weekday}, ${h.date}`} title={h.greeting} intro={tr("en").edition.dayIntro} demo />;
}
