import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-12">
      <p className="headline text-[2.6rem]">Brief<span className="text-accent">.</span></p>
      <p className="mt-1 text-ink-2">A private morning news hub.</p>
      <LoginForm />
      <p className="mt-10 text-sm text-ink-3">
        Just looking? <Link href="/demo" className="font-semibold text-ink underline underline-offset-4">Open the public demo</Link> with fictional sample stories.
      </p>
    </main>
  );
}
