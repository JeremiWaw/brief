import { FollowsView } from "@/components/follows-view";
import { demoCategories, demoFollows, demoSources } from "@/demo/fixtures";

export const metadata = { title: "Follows" };

export default function DemoFollows() {
  return <FollowsView follows={demoFollows} sources={demoSources} categories={demoCategories} lang="en" />;
}
