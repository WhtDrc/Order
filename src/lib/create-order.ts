import "server-only";
import { normalizePhone } from "@/lib/phone";
import { createQrisCharge } from "@/lib/payments";
import { isDynamicQris, resolveProvider } from "@/lib/payments/provider";
import { getPoState } from "@/lib/po";
import { computeTotals, priceCart, type PricingItem } from "@/lib/pricing";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPaymentContext } from "@/lib/tenant-config";
import type { Tenant } from "@/lib/tenant";
import type { CreateOrderInput } from "@/lib/validation";

type Result = { ok: true; orderToken: string } | { ok: false; error: string; status: number };
const fail = (error: string, status = 400): Result => ({ ok: false, error, status });

const MAX_UNPAID = 3; // batas pesanan belum dibayar per meja / nomor WA (anti-iseng)
const UNPAID_WINDOW_MIN = 30;

/**
 * Seluruh validasi dan perhitungan harga dilakukan di server. Input dari browser tidak dipercaya.
 * `tenant` berasal dari alamat toko, BUKAN dari body request, dan semua query difilter dengan tenant.id.
 */
export async function createOrder(tenant: Tenant, input: CreateOrderInput): Promise<Result> {
  const admin = createAdminClient();
  const dynamicQris = isDynamicQris(resolveProvider(tenant.payment_provider));

  const { data: store } = await admin.from("store_settings").select("*").eq("tenant_id", tenant.id).single();
  if (!store) return fail("Pengaturan toko belum siap.", 500);
  if (!store.is_open) return fail(store.closed_message, 403);
  if (input.paymentMethod === "cash" && !store.accept_cash) return fail("Pembayaran tunai tidak tersedia.");
  if (input.paymentMethod === "qris" && !(store.accept_qris && (dynamicQris || store.qris_image_url))) return fail("QRIS tidak tersedia.");

  let tableId: string | null = null;
  let periodId: string | null = null;
  let pickupDate: string | null = null;
  let orderType = input.orderType;

  if (input.scope === "table") {
    const { data: table } = await admin.from("dining_tables").select("id, is_active").eq("tenant_id", tenant.id).eq("token", input.tableToken ?? "").maybeSingle();
    if (!table?.is_active) return fail("Meja tidak ditemukan.", 404);
    if (orderType === "takeaway" && !store.accept_takeaway) return fail("Pesanan bawa pulang tidak tersedia.");
    tableId = table.id;
  } else {
    const po = await getPoState(admin, tenant.id);
    if (po.kind !== "open") return fail(store.po_closed_message, 403);
    if (!input.customerName || !input.customerPhone) return fail("Nama dan nomor WhatsApp wajib diisi untuk PO.");
    periodId = po.period.id;
    pickupDate = po.period.pickup_date;
    orderType = "preorder";
  }

  let phone: string | null = null;
  if (input.customerPhone) {
    phone = normalizePhone(input.customerPhone);
    if (!phone) return fail("Nomor WhatsApp tidak valid.");
  }

  // Harga dihitung ulang dari database.
  const ids = [...new Set(input.items.map((i) => i.itemId))];
  const { data: rows } = await admin
    .from("menu_items")
    .select("id, name, price, is_available, prep_minutes, option_groups(id, name, is_required, allow_multiple, options(id, name, price_delta, is_available))")
    .eq("tenant_id", tenant.id)
    .in("id", ids);
  const menu = new Map<string, PricingItem>(((rows ?? []) as unknown as PricingItem[]).map((r) => [r.id, r]));
  const priced = priceCart(input.items, menu);
  if (!priced.ok) return fail(priced.error);
  const totals = computeTotals(priced.subtotal, Number(store.tax_percent), Number(store.service_percent));

  // Anti-iseng: batasi pesanan yang belum dibayar.
  const since = new Date(Date.now() - UNPAID_WINDOW_MIN * 60_000).toISOString();
  const unpaid = () => admin.from("orders").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("status", "awaiting_payment").gte("created_at", since);
  if (tableId) {
    const { count } = await unpaid().eq("table_id", tableId);
    if ((count ?? 0) >= MAX_UNPAID) return fail("Masih ada pesanan di meja ini yang belum dibayar. Selesaikan atau batalkan dulu.", 429);
  }
  if (phone) {
    const { count } = await unpaid().eq("customer_phone", phone);
    if ((count ?? 0) >= MAX_UNPAID) return fail("Masih ada pesanan yang belum dibayar. Selesaikan atau batalkan dulu.", 429);
  }

  const orderId = crypto.randomUUID(); // dipakai juga sebagai order_id di gateway
  const { data: order, error } = await admin
    .from("orders")
    .insert({
      id: orderId, tenant_id: tenant.id, table_id: tableId, po_period_id: periodId, order_type: orderType, pickup_date: pickupDate,
      customer_name: input.customerName || null, customer_phone: phone, note: input.note || null,
      payment_method: input.paymentMethod, subtotal: totals.subtotal, tax: totals.tax,
      service_fee: totals.service, total: totals.total,
    })
    .select("id, order_token").single();
  if (error || !order) {
    console.error("[create-order] insert order:", error?.message);
    return fail("Gagal membuat pesanan. Coba lagi.", 500);
  }

  const { error: itemsError } = await admin.from("order_items").insert(
    priced.lines.map((l) => ({
      order_id: orderId, tenant_id: tenant.id, menu_item_id: l.menu_item_id, name: l.name, price: l.price, qty: l.qty,
      note: l.note, options: l.options, prep_minutes: l.prep_minutes,
    })),
  );
  if (itemsError) {
    console.error("[create-order] insert items:", itemsError.message);
    await admin.from("orders").delete().eq("id", orderId); // rollback supaya tidak ada pesanan kosong
    return fail("Gagal membuat pesanan. Coba lagi.", 500);
  }

  // QRIS dinamis: minta QR bernominal pas ke gateway. Gagal = pesanan dibatalkan, pelanggan diminta coba lagi.
  if (input.paymentMethod === "qris" && dynamicQris) {
    try {
      const charge = await createQrisCharge(await getPaymentContext(tenant.id, tenant.payment_provider), orderId, totals.total);
      const { error: saveError } = await admin
        .from("orders")
        .update({ payment_ref: charge.ref, qris_payload: charge.payload, payment_expires_at: charge.expiresAt })
        .eq("id", orderId);
      if (saveError) throw new Error(saveError.message);
    } catch (e) {
      console.error("[create-order] QRIS gagal:", e);
      await admin.from("orders").delete().eq("id", orderId);
      return fail("QRIS belum bisa dibuat. Coba lagi atau pilih bayar tunai.", 502);
    }
  }
  return { ok: true, orderToken: order.order_token };
}
