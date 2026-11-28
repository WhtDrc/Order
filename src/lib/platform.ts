import "server-only";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isPlatformHost } from "@/lib/tenant";

/** Admin platform = kalian (pemilik sistem). Daftar email di env PLATFORM_ADMIN_EMAILS, dipisah koma. */
export function isPlatformAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (process.env.PLATFORM_ADMIN_EMAILS ?? "")
    .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)
    .includes(email.toLowerCase());
}

/** Panel platform hanya ada di domain utama (bukan alamat toko) dan hanya untuk admin platform. */
export async function requirePlatformAdmin() {
  if (!(await isPlatformHost())) notFound();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/platform/login");
  if (!isPlatformAdminEmail(user.email)) redirect("/platform/login?e=1");
  return { id: user.id, email: user.email as string };
}

/** Alamat publik sebuah toko, mis. https://kopibudi.domainkamu.com */
export function storeUrl(slug: string): string {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  return `${root.startsWith("localhost") ? "http" : "https"}://${slug}.${root}`;
}
