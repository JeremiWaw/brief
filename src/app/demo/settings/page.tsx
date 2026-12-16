import { SettingsView } from "@/components/settings-view";
import { demoCategories, demoPrefs, demoSources } from "@/demo/fixtures";

export const metadata = { title: "Settings" };

export default function DemoSettings() {
  return (
    <SettingsView lang="en" prefs={demoPrefs} sources={demoSources} categories={demoCategories} demo
      ai={{ configured: false, model: null, requests: 0, tokens: 0, limits: { requests: 0, tokens: 0 } }} />
  );
}
