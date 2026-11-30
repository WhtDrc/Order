/** Link ke sebuah toko. Lokal: subdomain. Vercel (tanpa domain sendiri): /s/<slug>. */
export function storeUrl(slug: string, path = "") {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const suffix = path === "/" ? "" : path;

  if (root.startsWith("localhost")) {
    return `http://${slug}.${root}${suffix}`;
  }
  return `/s/${slug}${suffix}`; // relatif, otomatis ikut domain Vercel
}