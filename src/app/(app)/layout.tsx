import { Shell } from "@/components/shell";
import { RefreshController } from "@/components/refresh-controller";
import { ThemeSync } from "@/components/theme-sync";
import { requireUser } from "@/lib/auth/session";
import { lastSuccessfulRefresh } from "@/lib/repo";
import { getOwnerPrefs } from "@/lib/i18n-server";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [prefs, lastRefresh] = await Promise.all([getOwnerPrefs(user.id), lastSuccessfulRefresh(user.id)]);
  return (
    <Shell base="" lang={prefs.language} topRight={<RefreshController lastRefresh={lastRefresh} lang={prefs.language} />}>
      <ThemeSync theme={prefs.theme} />
      {children}
    </Shell>
  );
}
