import "server-only";
import { ORDER_TYPE_LABEL } from "@/lib/constants";
import { normalizePhone } from "@/lib/phone";
import { buildPaidReceipt, buildReadyMessage, buildReceipt, receiptNumber } from "@/lib/receipt";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIntegrations } from "@/lib/tenant-config";
import { dayKey, formatClock, formatDate } from "@/lib/time";
import { sendWhatsApp } from "@/lib/notify";
import type { OrderWithRelations } from "@/lib/types";

export type NotifyKind = "paid" | "ready" | "receipt";

/**
 * Kirim pesan WhatsApp ke pelanggan:
 *  - paid: struk lengkap saat pembayaran diterima (+ perkiraan waktu siap), untuk makan di tempat dan pre-order
 *  - ready: pesanan siap diambil
 *  - receipt: kirim ulang struk (tombol di Admin, Struk dan riwayat)
 * Tidak pernah melempar error (best effort) dan selalu dicatat di notification_log.
 */
export async function notifyOrder(orderId: string, kind: NotifyKind): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("orders").select("*, order_items(*), dining_tables(label)").eq("id", orderId).maybeSingle();
    if (!data) return;
    const order = data as unknown as OrderWithRelations;
    // Pengaturan dan kunci WA diambil dari toko pemilik pesanan ini, bukan toko lain.
    const [{ data: store }, integrations] = await Promise.all([
      admin.from("store_settings").select("name, receipt_footer").eq("tenant_id", data.tenant_id).single(),
      loadIntegrations(data.tenant_id),
    ]);
    if (!store) return;

    const phone = order.customer_phone ? normalizePhone(order.customer_phone) : null;
    let result: { status: string; detail: string };
    if (!phone) {
      result = { status: "skipped", detail: "tidak ada nomor WhatsApp" };
    } else {
      const pickup = order.pickup_date ? formatDate(order.pickup_date) : null;
      const place = order.dining_tables ? `Meja ${order.dining_tables.label}` : ORDER_TYPE_LABEL[order.order_type];
      const receiptOrder = { ...order, place, pickup_label: pickup };
      const no = receiptNumber(dayKey(order.paid_at ?? order.created_at), order.order_no);
      const message =
        kind === "paid"
          ? buildPaidReceipt(store.name, store.receipt_footer, no, receiptOrder, order.order_items, order.estimated_ready_at ? formatClock(order.estimated_ready_at) : null, order.estimated_minutes, pickup)
          : kind === "ready"
            ? buildReadyMessage(store.name, order.order_no)
            : buildReceipt(store.name, store.receipt_footer, receiptOrder, order.order_items);
      result = await sendWhatsApp(integrations.wa, phone, message);
    }
    await admin.from("notification_log").insert({ order_id: orderId, tenant_id: data.tenant_id, kind, status: result.status, detail: result.detail });
  } catch (e) {
    console.error("[notify] gagal:", e);
  }
}
