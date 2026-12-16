import { Shell } from "@/components/shell";
import { RefreshController } from "@/components/refresh-controller";
import { ThemeSync } from "@/components/theme-sync";
import { requireUser } from "@/lib/auth/session";
import { getCategories, lastSuccessfulRefresh } from "@/lib/repo";
import { getOwnerPrefs } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const prefs = await getOwnerPrefs(user.id);
  const [categories, lastRefresh] = await Promise.all([getCategories(prefs.language), lastSuccessfulRefresh(user.id)]);
  return (
    <Shell base="" categories={categories} lang={prefs.language} topRight={<RefreshController lastRefresh={lastRefresh} lang={prefs.language} />}>
      <ThemeSync theme={prefs.theme} />
      {children}
    </Shell>
  );
}
