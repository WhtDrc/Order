import { PAYMENT_LABEL } from "./constants";
import { formatRupiah } from "./format";
import type { OrderItem, OrderType, PaymentMethod } from "./types";

export interface ReceiptOrder {
  order_no: number; subtotal: number; tax: number; service_fee: number; total: number;
  payment_method: PaymentMethod | null; order_type: OrderType; customer_name: string | null;
  place: string | null; pickup_label: string | null;
}

/** Teks struk untuk WhatsApp. Dipakai server (kirim otomatis) dan browser (tombol kirim manual). */
export function buildReceipt(storeName: string, footer: string, order: ReceiptOrder, items: Pick<OrderItem, "name" | "qty" | "price" | "options">[]): string {
  const lines = [`*${storeName}*`, `Struk pesanan #${order.order_no}`];
  if (order.customer_name) lines.push(`Atas nama: ${order.customer_name}`);
  if (order.place) lines.push(order.place);
  if (order.pickup_label) lines.push(`Pengambilan: ${order.pickup_label}`);
  lines.push("");
  for (const it of items) {
    const opt = it.options?.length ? ` (${it.options.map((o) => o.name).join(", ")})` : "";
    lines.push(`${it.qty}x ${it.name}${opt}`, `    ${formatRupiah(it.price * it.qty)}`);
  }
  lines.push("");
  lines.push(`Subtotal: ${formatRupiah(order.subtotal)}`);
  if (order.service_fee) lines.push(`Layanan: ${formatRupiah(order.service_fee)}`);
  if (order.tax) lines.push(`Pajak: ${formatRupiah(order.tax)}`);
  lines.push(`*Total: ${formatRupiah(order.total)}*`);
  lines.push(`Dibayar: ${order.payment_method ? PAYMENT_LABEL[order.payment_method] : "-"} (LUNAS)`, "", footer);
  return lines.join("\n");
}

/** Nomor struk yang jelas: tanggal (jam toko) + nomor pesanan toko itu, mis. 20261125-0012. */
export const receiptNumber = (dayKeyValue: string, orderNo: number) => `${dayKeyValue.replaceAll("-", "")}-${String(orderNo).padStart(4, "0")}`;

/**
 * Struk lengkap yang dikirim ke pelanggan SAAT PEMBAYARAN DITERIMA (makan di tempat dan pre-order),
 * disertai perkiraan waktu siap atau tanggal pengambilan.
 */
export function buildPaidReceipt(
  storeName: string, footer: string, receiptNo: string, order: ReceiptOrder,
  items: Pick<OrderItem, "name" | "qty" | "price" | "options">[],
  estimateClock: string | null, minutes: number | null, pickupLabel: string | null,
): string {
  const lines = [`*${storeName}*`, "Pembayaran sudah kami terima. Terima kasih!", `No. struk: ${receiptNo}`];
  if (estimateClock && minutes) lines.push(`Perkiraan siap pukul ${estimateClock} (sekitar ${minutes} menit).`);
  else if (pickupLabel) lines.push(`Pesanan bisa diambil pada ${pickupLabel}.`);
  lines.push("", buildReceipt(storeName, footer, order, items), "", "Kami kabari lagi saat pesanan sudah siap.");
  return lines.join("\n");
}

export const buildReadyMessage = (storeName: string, orderNo: number) =>
  `*${storeName}*\nPesanan #${orderNo} sudah siap. Silakan diambil. Terima kasih!`;
