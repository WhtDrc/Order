import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// Next.js 16: proxy.ts menggantikan middleware.ts.
// Hanya memastikan sudah login untuk area staf toko (/kasir, /admin) dan panel platform (/platform).
// Role dan toko dicek di server (requireStaff / requirePlatformAdmin) dan oleh RLS.
export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const path = request.nextUrl.pathname;
  const isPlatform = path === "/platform" || path.startsWith("/platform/");
  if (user || path === "/platform/login") return response;

  const url = request.nextUrl.clone();
  url.pathname = isPlatform ? "/platform/login" : "/login";
  url.search = "";
  if (!isPlatform) url.searchParams.set("next", path);
  const redirect = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = { matcher: ["/kasir/:path*", "/admin/:path*", "/platform/:path*"] };
