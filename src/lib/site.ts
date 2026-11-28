import "server-only";
import { headers } from "next/headers";

/** URL publik toko yang sedang dibuka (untuk isi QR meja). Bisa lewat subdomain (slug.domain) atau jalur (/s/slug). */
export async function siteUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.includes(".localhost") ? "http" : "https");
  const slug = h.get("x-store-slug");
  if (slug) return `${proto}://${host}/s/${slug}`;
  return `${proto}://${host}`;
}
