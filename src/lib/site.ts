import "server-only";
import { headers } from "next/headers";

/** URL publik toko yang sedang dibuka (untuk isi QR meja). Tiap toko punya subdomain sendiri, jadi diambil dari alamat request. */
export async function siteUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.includes(".localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
