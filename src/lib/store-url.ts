/**
 * Link ke sebuah toko.
 * - Development (npm run dev): subdomain, mis. http://demo-1.localhost:3000
 * - Production (Vercel): https://q-order-lac.vercel.app/s/demo-1
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://q-order-lac.vercel.app").replace(/\/$/, "");
const DEV_ROOT = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";

export function storeUrl(slug: string, path = "") {
  const suffix = path === "/" ? "" : path;

  if (process.env.NODE_ENV !== "production") {
    return `http://${slug}.${DEV_ROOT}${suffix}`;
  }
  return `${SITE_URL}/s/${slug}${suffix}`;
}