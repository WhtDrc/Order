import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";

/** Satu toko (tenant). Tiap toko = satu alamat (subdomain) dan satu set data yang terkunci di database. */
export interface Tenant {
  id: string;
  slug: string;
  name: string;
  payment_provider: "manual" | "midtrans";
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
export const RESERVED_SLUGS = ["www", "app", "api", "admin", "platform", "login", "static", "mail", "support", "localhost"];

const hostOnly = (value: string | null | undefined) => (value ?? "").toLowerCase().split(":")[0];

/** kopibudi.domainkamu.com -> "kopibudi". Null kalau host bukan subdomain dari NEXT_PUBLIC_ROOT_DOMAIN. */
export function subdomainFromHost(rawHost: string | null | undefined): string | null {
  const host = hostOnly(rawHost);
  const root = hostOnly(process.env.NEXT_PUBLIC_ROOT_DOMAIN);
  if (!root || !host.endsWith(`.${root}`)) return null;
  const sub = host.slice(0, -(root.length + 1));
  return SLUG_RE.test(sub) && !RESERVED_SLUGS.includes(sub) ? sub : null;
}

/** Slug toko untuk request ini. Saat uji lokal (bukan production) boleh dipaksa lewat DEV_TENANT_SLUG. */
export function slugFromHost(rawHost: string | null | undefined): string | null {
  const sub = subdomainFromHost(rawHost);
  if (sub) return sub;
  const dev = process.env.DEV_TENANT_SLUG;
  return process.env.NODE_ENV !== "production" && dev && SLUG_RE.test(dev) ? dev : null;
}

// Cache singkat (30 detik) supaya tidak bertanya ke database di setiap request. Hanya hasil yang ditemukan.
const memo = new Map<string, { at: number; tenant: Tenant }>();
const TTL_MS = 30_000;

export function forgetTenant(slug: string) {
  memo.delete(slug);
}

async function loadTenant(slug: string): Promise<Tenant | null> {
  const hit = memo.get(slug);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.tenant;
  const { data } = await createAdminClient()
    .from("tenants").select("id, slug, name, payment_provider")
    .eq("slug", slug).eq("is_active", true).maybeSingle();
  if (!data) return null;
  if (memo.size > 500) memo.clear();
  memo.set(slug, { at: Date.now(), tenant: data as Tenant });
  return data as Tenant;
}

async function requestHost(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-host") ?? h.get("host");
}

/** Slug yang diminta lewat alamat (belum tentu toko yang aktif). */
export const getRequestedSlug = cache(async (): Promise<string | null> => {
  const h = await headers();
  const viaHeader = h.get("x-store-slug");
  if (viaHeader && SLUG_RE.test(viaHeader) && !RESERVED_SLUGS.includes(viaHeader)) return viaHeader;
  return slugFromHost(await requestHost());
});

/** Toko untuk request ini, atau null (domain utama / toko tidak ada / toko dinonaktifkan). */
export const getTenant = cache(async (): Promise<Tenant | null> => {
  const slug = await getRequestedSlug();
  return slug ? loadTenant(slug) : null;
});

export async function requireTenant(): Promise<Tenant> {
  const tenant = await getTenant();
  if (!tenant) notFound();
  return tenant;
}

/** True kalau request datang dari domain utama (bukan alamat toko). Dipakai untuk panel platform. */
export async function isPlatformHost(): Promise<boolean> {
  const h = await headers();
  if (h.get("x-store-slug")) return false;
  return subdomainFromHost(await requestHost()) === null;
}
