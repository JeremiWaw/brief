import { TodayView } from "@/components/today-view";
import { demoToday } from "@/demo/data";
import { demoCategories } from "@/demo/fixtures";

export default function DemoToday() {
  return <TodayView data={demoToday()} categories={demoCategories} base="/demo" lang="en" demo />;
}
