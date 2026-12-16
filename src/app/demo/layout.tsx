import { Shell } from "@/components/shell";
import { demoCategories } from "@/demo/fixtures";
import { tr } from "@/lib/i18n";

export const metadata = { title: { default: "Demo", template: "%s · Brief demo" } };

/** Public, isolated demo in English (portfolio audience): static fictional fixtures only. No database, auth, refresh or AI. */
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <Shell base="/demo" categories={demoCategories} lang="en" demo topRight={<span className="rounded-full border border-rule px-3 py-1.5 text-xs text-ink-3">{tr("en").demo.refreshDisabled}</span>}>
      {children}
    </Shell>
  );
}
