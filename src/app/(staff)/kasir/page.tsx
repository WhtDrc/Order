import type { Metadata } from "next";
import { OrderBoard } from "@/components/kasir/order-board";
import { SummaryBar } from "@/components/kasir/summary-bar";
import { requireStaff } from "@/lib/auth/session";
import { CAN_HANDLE_PAYMENT } from "@/lib/constants";
import { fetchActiveOrders, fetchTodaySummary } from "@/lib/orders";
import { getStoreSettings } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pesanan" };

export default async function KasirPage() {
  const staff = await requireStaff();
  const supabase = await createClient();
  const showSummary = CAN_HANDLE_PAYMENT.includes(staff.role);

  const [orders, summary, store] = await Promise.all([
    fetchActiveOrders(supabase),
    showSummary ? fetchTodaySummary(supabase) : Promise.resolve(null),
    getStoreSettings(),
  ]);

  return (
    <div className="grid gap-6">
      {summary && <SummaryBar summary={summary} />}
      <OrderBoard orders={orders} role={staff.role} tenantId={staff.tenantId} store={{ name: store.name, receipt_footer: store.receipt_footer, address: store.address, phone: store.phone }} />
    </div>
  );
}
