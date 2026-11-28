import type { SupabaseClient } from "@supabase/supabase-js";
import type { PoPeriod } from "./types";

export type PoState =
  | { kind: "open"; period: PoPeriod }
  | { kind: "soon"; period: PoPeriod }
  | { kind: "full"; period: PoPeriod }
  | { kind: "closed" };

/** Status PO saat ini. Pakai client service role (perlu menghitung pesanan untuk kuota). */
export async function getPoState(admin: SupabaseClient, tenantId: string, now = new Date()): Promise<PoState> {
  const { data } = await admin
    .from("po_periods").select("*")
    .eq("tenant_id", tenantId)
    .eq("is_closed_manually", false)
    .gt("closes_at", now.toISOString())
    .order("opens_at", { ascending: true })
    .limit(1).maybeSingle();
  if (!data) return { kind: "closed" };

  const period = data as PoPeriod;
  if (new Date(period.opens_at) > now) return { kind: "soon", period };
  if (period.quota !== null) {
    const { count } = await admin.from("orders").select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId).eq("po_period_id", period.id).neq("status", "cancelled");
    if ((count ?? 0) >= period.quota) return { kind: "full", period };
  }
  return { kind: "open", period };
}
