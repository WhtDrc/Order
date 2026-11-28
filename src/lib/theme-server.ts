import "server-only";
import { getStaff } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tenant } from "@/lib/tenant";
import { assetPrefix, buildCss, defaultTheme, sanitizeTheme, type Theme } from "@/lib/theme";
import { ttlCached } from "@/lib/ttl-cache";

export interface LoadedTheme { theme: Theme; css: string; preview: boolean }

async function loadRaw(tenantId: string, which: "draft" | "published"): Promise<unknown> {
  const { data, error } = await createAdminClient().from("store_themes").select(which).eq("tenant_id", tenantId).maybeSingle();
  if (error) throw error; // jangan di-cache saat database bermasalah
  return (data as Record<string, unknown> | null)?.[which] ?? {};
}

/**
 * Tema untuk halaman pelanggan. Pelanggan melihat yang DITERBITKAN (cache 15 detik).
 * Pratinjau (?preview=1) memperlihatkan DRAF, hanya kalau yang membuka adalah owner toko ini.
 */
export async function getTheme(tenant: Tenant, opts: { preview?: boolean } = {}): Promise<LoadedTheme> {
  const ctx = { assetPrefix: assetPrefix(tenant.id) };
  try {
    if (opts.preview) {
      const staff = await getStaff();
      if (staff?.role === "owner" && staff.tenantId === tenant.id) {
        const theme = sanitizeTheme(await loadRaw(tenant.id, "draft"), { ...ctx, forceTouched: true });
        return { theme, css: buildCss(theme), preview: true };
      }
    }
    const raw = await ttlCached(`theme:${tenant.id}`, 15_000, () => loadRaw(tenant.id, "published"));
    const theme = sanitizeTheme(raw, ctx);
    return { theme, css: buildCss(theme), preview: false };
  } catch {
    const theme = sanitizeTheme({}, ctx); // gagal baca: tampilan lama, jangan menghalangi pelanggan memesan
    return { theme, css: "", preview: false };
  }
}

/** Untuk form Tampilan: draf yang sedang diedit (sudah dibersihkan) dan apakah ada perubahan yang belum diterbitkan. */
export async function getThemeForEditing(tenantId: string): Promise<{ draft: Theme; hasUnpublished: boolean }> {
  const ctx = { assetPrefix: assetPrefix(tenantId) };
  const { data } = await createAdminClient().from("store_themes").select("draft, published").eq("tenant_id", tenantId).maybeSingle();
  const row = (data ?? {}) as { draft?: object; published?: object };
  const draftRaw = row.draft ?? {}, publishedRaw = row.published ?? {};
  const draftEmpty = Object.keys(draftRaw).length === 0, publishedEmpty = Object.keys(publishedRaw).length === 0;

  const draft = !draftEmpty
    ? sanitizeTheme(draftRaw, { ...ctx, forceTouched: true })
    : !publishedEmpty ? sanitizeTheme(publishedRaw, { ...ctx, forceTouched: true }) : defaultTheme();
  const hasUnpublished = publishedEmpty ? !draftEmpty : JSON.stringify(draft) !== JSON.stringify(sanitizeTheme(publishedRaw, { ...ctx, forceTouched: true }));
  return { draft, hasUnpublished };
}
