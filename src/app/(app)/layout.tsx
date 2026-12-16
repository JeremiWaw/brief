import { Shell } from "@/components/shell";
import { RefreshController } from "@/components/refresh-controller";
import { ThemeSync } from "@/components/theme-sync";
import { requireUser } from "@/lib/auth/session";
import { getCategories, getPreferences, lastSuccessfulRefresh } from "@/lib/repo";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  const [categories, prefs, lastRefresh] = await Promise.all([getCategories(), getPreferences(user.id), lastSuccessfulRefresh(user.id)]);
  return (
    <Shell base="" categories={categories} topRight={<RefreshController lastRefresh={lastRefresh} />}>
      <ThemeSync theme={prefs.theme} />
      {children}
    </Shell>
  );
}
