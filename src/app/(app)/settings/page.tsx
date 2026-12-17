import { SettingsView } from "@/components/settings-view";
import { requireUser } from "@/lib/auth/session";
import { getCategories, listSources } from "@/lib/repo";
import { aiConfigured, aiModel, aiUsageToday } from "@/lib/ai/provider";
import { currentLang, getOwnerPrefs } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { logoutAction } from "@/app/login/actions";
import { addSource, deleteSource, saveSections, setLanguage, setTheme, updateSource } from "../actions";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.settings };
}

export default async function SettingsPage() {
  const user = await requireUser();
  const prefs = await getOwnerPrefs(user.id);
  const [sources, categories, usage] = await Promise.all([listSources(user.id), getCategories(prefs.language), aiUsageToday(user.id)]);
  const configured = aiConfigured();
  return (
    <SettingsView
      prefs={prefs}
      sources={sources}
      categories={categories}
      ai={{ configured, model: configured ? aiModel() : null, ...usage }}
      lang={prefs.language}
      email={user.email}
      actions={{ setTheme, setLanguage, saveSections, addSource, updateSource, deleteSource, logout: logoutAction }}
    />
  );
}
