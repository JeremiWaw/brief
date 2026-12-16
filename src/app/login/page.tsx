import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { currentLang } from "@/lib/i18n-server";
import { tr } from "@/lib/i18n";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: tr(await currentLang()).meta.signIn };
}

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  const lang = await currentLang();
  const t = tr(lang).login;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-12">
      <p className="headline text-[2.6rem]">Brief<span className="text-accent">.</span></p>
      <p className="mt-1 text-ink-2">{t.tagline}</p>
      <LoginForm lang={lang} />
      <p className="mt-10 text-sm text-ink-3">
        {t.demoPrompt} <Link href="/demo" className="font-semibold text-ink underline underline-offset-4">{t.demoLink}</Link>{t.demoSuffix}
      </p>
    </main>
  );
}
