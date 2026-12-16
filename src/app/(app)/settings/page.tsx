import { SettingsView } from "@/components/settings-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, getPreferences, listSources } from "@/lib/repo";
import { aiConfigured, aiModel, aiUsageToday } from "@/lib/ai/provider";
import { addSource, deleteSource, saveInterests, setTheme, updateDiscoveryQuery, updateSource } from "../actions";
import { logoutAction } from "@/app/login/actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [prefs, sources, categories, usage] = await Promise.all([getPreferences(user.id), listSources(user.id), getCategories(), aiUsageToday(user.id)]);
  return (
    <SettingsView
      prefs={prefs}
      sources={sources}
      categories={categories}
      email={user.email}
      ai={{ configured: aiConfigured(), model: aiConfigured() ? aiModel() : null, ...usage }}
      actions={{ setTheme, saveInterests, addSource, updateSource, deleteSource, updateDiscoveryQuery, logout: logoutAction }}
    />
  );
}
