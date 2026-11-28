import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, MenuItem } from "./types";

const bySort = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;

/** Menu SATU toko. tenantId wajib: query tidak pernah mengambil menu toko lain. */
export async function fetchMenu(supabase: SupabaseClient, tenantId: string): Promise<{ categories: Category[]; items: MenuItem[] }> {
  const [c, i] = await Promise.all([
    supabase.from("categories").select("*").eq("tenant_id", tenantId).eq("is_active", true).order("sort_order"),
    supabase.from("menu_items").select("*, option_groups(*, options(*))").eq("tenant_id", tenantId).order("sort_order"),
  ]);
  if (c.error || i.error) throw new Error(`Gagal memuat menu: ${c.error?.message ?? i.error?.message}`);

  const items = (i.data as unknown as MenuItem[]).map((it) => ({
    ...it,
    option_groups: [...it.option_groups].sort(bySort).map((g) => ({ ...g, options: [...g.options].sort(bySort) })),
  }));
  return { categories: c.data as Category[], items };
}
