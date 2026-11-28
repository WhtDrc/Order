import { NextRequest, NextResponse } from "next/server";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;
const RESERVED = new Set(["www", "app", "api", "admin", "platform", "login", "static", "mail", "support", "localhost"]);
const COOKIE = "store-slug";

// Routing toko lewat jalur: /s/[slug]/...  (alternatif subdomain, buat yang belum punya domain sendiri).
// Saat masuk lewat /s/[slug], slug disimpan di cookie supaya navigasi internal (Link /po, /login, dst) tetap ke toko yang sama.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Rute platform tidak pernah pakai konteks toko.
  const isPlatform = pathname === "/platform" || pathname.startsWith("/platform/");

  const match = pathname.match(/^\/s\/([^/]+)(\/.*)?$/);
  if (match && !isPlatform) {
    const slug = match[1].toLowerCase();
    if (SLUG_RE.test(slug) && !RESERVED.has(slug)) {
      const rest = match[2] || "/";
      const url = req.nextUrl.clone();
      url.pathname = rest;
      const headers = new Headers(req.headers);
      headers.set("x-store-slug", slug);
      const res = NextResponse.rewrite(url, { request: { headers } });
      res.cookies.set(COOKIE, slug, { path: "/", sameSite: "lax", httpOnly: false });
      return res;
    }
  }

  if (!isPlatform) {
    const fromCookie = req.cookies.get(COOKIE)?.value;
    if (fromCookie && SLUG_RE.test(fromCookie) && !RESERVED.has(fromCookie)) {
      const headers = new Headers(req.headers);
      headers.set("x-store-slug", fromCookie);
      return NextResponse.next({ request: { headers } });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
