import { SettingsView } from "@/components/settings-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources } from "@/lib/repo";
import { aiConfigured, aiModel, aiUsageToday } from "@/lib/ai/provider";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { addSource, deleteSource, saveInterests, setLanguage, setOnlyMyLanguage, setTheme, updateDiscoveryQuery, updateSource } from "../actions";
import { logoutAction } from "@/app/login/actions";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.settings };
}

export default async function SettingsPage() {
  const user = await requireUser();
  const prefs = await getOwnerPrefs(user.id);
  const [sources, categories, usage] = await Promise.all([listSources(user.id), getCategories(prefs.language), aiUsageToday(user.id)]);
  return (
    <SettingsView
      lang={prefs.language}
      prefs={prefs}
      sources={sources}
      categories={categories}
      email={user.email}
      ai={{ configured: aiConfigured(), model: aiConfigured() ? aiModel() : null, ...usage }}
      actions={{ setTheme, setLanguage, setOnlyMyLanguage, saveInterests, addSource, updateSource, deleteSource, updateDiscoveryQuery, logout: logoutAction }}
    />
  );
}
