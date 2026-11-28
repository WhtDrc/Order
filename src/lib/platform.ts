import "server-only";
import { headers } from "next/headers";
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

/** Alamat publik sebuah toko. Bisa subdomain (https://slug.domain) atau jalur (https://domain/s/slug) kalau belum punya domain sendiri. */
export async function storeUrl(slug: string): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  const mode = process.env.NEXT_PUBLIC_STORE_ROUTING;
  const usePath = mode === "path" || (!mode && host.includes("vercel.app"));
  if (usePath) return `${proto}://${host}/s/${slug}`;

  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  return `${root.startsWith("localhost") ? "http" : "https"}://${slug}.${root}`;
}
