import { RecapPageView } from "@/components/recap-page";
import { demoRecap } from "@/demo/data";
import { demoCategories } from "@/demo/fixtures";

export const metadata = { title: "Recap" };

export default async function DemoRecap({ searchParams }: PageProps<"/demo/recap">) {
  const sp = await searchParams;
  const period = sp.period === "week" ? "week" : "day";
  const week = period === "week" && sp.w === "prev" ? "previous" : "current";
  return <RecapPageView recap={demoRecap(period, week)} categories={demoCategories} lang="en" base="/demo" period={period} week={week} />;
}
