import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Untuk Client Component (realtime). Sesi dibaca dari cookie. */
export function createClient() {
  return createBrowserClient(env.supabaseUrl(), env.supabaseKey());
}
