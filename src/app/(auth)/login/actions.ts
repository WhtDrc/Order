"use server";

import { redirect } from "next/navigation";
import { USERNAME_RE, normalizeUsername, usernameToEmail } from "@/lib/auth/username";
import { createClient } from "@/lib/supabase/server";
import { getTenant } from "@/lib/tenant";

export interface LoginState { error?: string }
const GENERIC_ERROR = "Username atau password salah.";

/** Hanya izinkan path internal supaya tidak jadi open redirect. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/kasir";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!USERNAME_RE.test(username) || password.length < 6 || password.length > 72) return { error: GENERIC_ERROR };

  // Staf hanya bisa masuk lewat alamat tokonya sendiri.
  const tenant = await getTenant();
  if (!tenant) return { error: "Buka halaman login lewat alamat toko kamu." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username, tenant.slug), password });
  if (error || !data.user) return { error: GENERIC_ERROR };

  const { data: profile } = await supabase.from("profiles").select("is_active, tenant_id").eq("id", data.user.id).maybeSingle();
  if (profile && profile.tenant_id !== tenant.id) {
    await supabase.auth.signOut();
    return { error: GENERIC_ERROR };
  }
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { error: "Akun tidak aktif. Hubungi owner toko." };
  }
  redirect(safeNext(formData.get("next")));
}
