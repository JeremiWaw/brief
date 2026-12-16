import { Shell } from "@/components/shell";
import { demoCategories } from "@/demo/fixtures";

export const metadata = { title: { default: "Demo", template: "%s · Brief demo" } };

/** Public, isolated demo: static fictional fixtures only. Imports no database, auth, refresh or AI code. */
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <Shell base="/demo" categories={demoCategories} demo topRight={<span className="rounded-full border border-rule px-3 py-1.5 text-xs text-ink-3">Demo · refresh disabled</span>}>
      {children}
    </Shell>
  );
}
