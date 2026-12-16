"use server";

import { redirect } from "next/navigation";
import { login, logout } from "@/lib/auth/session";

export async function loginAction(_prev: { error: string } | null, form: FormData): Promise<{ error: string } | null> {
  const email = String(form.get("email") ?? "").slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Enter your email and password." };
  const res = await login(email, password);
  if (!res.ok) return { error: res.error };
  redirect("/");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}
