import { SettingsView } from "@/components/settings-view";
import { demoCategories, demoPrefs, demoSources } from "@/demo/fixtures";

export const metadata = { title: "Settings" };

export default function DemoSettings() {
  return <SettingsView prefs={demoPrefs} sources={demoSources} categories={demoCategories} ai={null} lang="en" />;
}
