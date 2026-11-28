import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_STATUSES } from "./constants";
import type { OrderWithRelations, TodaySummary } from "./types";
import { startOfDayISO } from "./time";

export async function fetchActiveOrders(supabase: SupabaseClient): Promise<OrderWithRelations[]> {
  const { data, error } = await supabase
    .from("orders").select("*, order_items(*), dining_tables(label)")
    .in("status", [...ACTIVE_STATUSES]).order("created_at", { ascending: true });
  if (error) throw new Error(`Gagal memuat pesanan: ${error.message}`);
  return (data ?? []) as unknown as OrderWithRelations[];
}

export async function fetchTodaySummary(supabase: SupabaseClient): Promise<TodaySummary> {
  const { data, error } = await supabase
    .from("orders").select("total, payment_method")
    .eq("payment_status", "paid").neq("status", "cancelled").gte("paid_at", startOfDayISO());
  if (error) throw new Error(`Gagal memuat ringkasan: ${error.message}`);

  const s: TodaySummary = { count: 0, revenue: 0, cash: 0, qris: 0 };
  for (const row of data ?? []) {
    s.count += 1;
    s.revenue += row.total;
    if (row.payment_method === "cash") s.cash += row.total;
    if (row.payment_method === "qris") s.qris += row.total;
  }
  return s;
}
