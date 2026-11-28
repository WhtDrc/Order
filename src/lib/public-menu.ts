import "server-only";
import { fetchMenu } from "@/lib/menu";
import { createAdminClient } from "@/lib/supabase/admin";
import { ttlCached } from "@/lib/ttl-cache";

/** Menu untuk halaman pelanggan. Di-cache 20 detik per toko supaya ringan saat ramai (pembuatan pesanan tetap memvalidasi ketersediaan dengan data segar). */
export const fetchPublicMenu = (tenantId: string) =>
  ttlCached(`menu:${tenantId}`, 20_000, () => fetchMenu(createAdminClient(), tenantId));
