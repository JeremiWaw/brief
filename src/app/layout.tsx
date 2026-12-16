import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], display: "swap" });
const newsreader = Newsreader({ variable: "--font-newsreader", subsets: ["latin", "latin-ext"], display: "swap", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: "Brief", template: "%s · Brief" },
  description: "Spokojny, prywatny poranny serwis informacyjny. A calm personal morning news hub.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#111113" },
  ],
};

// Resolves the stored theme preference (system/light/dark) before first paint to avoid a flash.
// Also sets <html lang> from the language cookie (the root layout stays static so the public demo can be prerendered).
const themeScript = `(function(){var h=document.documentElement;try{var m=document.cookie.match(/(?:^|; )brief-lang=(pl|en)/);h.lang=location.pathname.indexOf('/demo')===0?'en':(m?m[1]:'pl');}catch(e){}try{var p=localStorage.getItem('brief-theme')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);h.dataset.theme=d?'dark':'light';}catch(e){h.dataset.theme='light';}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${inter.variable} ${newsreader.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
