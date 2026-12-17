import { Shell } from "@/components/shell";
import { tr } from "@/lib/i18n";

export const metadata = { title: { default: "Demo", template: "%s · Brief demo" } };

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <Shell base="/demo" lang="en" demo topRight={<span className="rounded-full border border-rule px-3 py-1.5 text-xs text-ink-3">{tr("en").demo.refreshDisabled}</span>}>
      {children}
    </Shell>
  );
}
