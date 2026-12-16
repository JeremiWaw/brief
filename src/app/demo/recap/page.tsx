import { RecapPageView } from "@/components/recap-page";
import { demoRecap } from "@/demo/data";
import { demoCategories } from "@/demo/fixtures";

export const metadata = { title: "Recap" };

export default async function DemoRecap({ searchParams }: PageProps<"/demo/recap">) {
  const period = (await searchParams).period === "week" ? "week" : "day";
  return <RecapPageView recap={demoRecap(period)} categories={demoCategories} lang="en" base="/demo" period={period} />;
}
