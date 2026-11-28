import { createHash, timingSafeEqual } from "node:crypto";

export interface MidtransNotification {
  order_id?: string; status_code?: string; gross_amount?: string; signature_key?: string;
  transaction_status?: string; fraud_status?: string;
}

/** Rumus resmi Midtrans: SHA512(order_id + status_code + gross_amount + server_key). */
export function signatureFor(orderId: string, statusCode: string, grossAmount: string, serverKey: string): string {
  return createHash("sha512").update(orderId + statusCode + grossAmount + serverKey).digest("hex");
}

export function verifySignature(n: MidtransNotification, serverKey: string | undefined): boolean {
  if (!serverKey || !n.order_id || !n.status_code || !n.gross_amount || !n.signature_key) return false;
  const expected = Buffer.from(signatureFor(n.order_id, n.status_code, n.gross_amount, serverKey));
  const given = Buffer.from(n.signature_key.toLowerCase());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export type PaymentOutcome = "paid" | "failed" | "pending";

export function outcomeOf(status: string | undefined, fraud?: string): PaymentOutcome {
  if (status === "settlement" || (status === "capture" && (fraud ?? "accept") === "accept")) return "paid";
  if (status === "expire" || status === "cancel" || status === "deny" || status === "failure") return "failed";
  return "pending";
}

/** Waktu Midtrans ("2026-11-13 12:30:00") adalah WIB (UTC+7). Hasil: ISO UTC, atau null kalau format salah. */
export function parseMidtransTime(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value.replace(" ", "T")}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
