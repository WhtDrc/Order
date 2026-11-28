import "server-only";
import { parseMidtransTime } from "./helpers";

export interface QrisCharge { ref: string; payload: string; expiresAt: string | null }
/** Kunci Midtrans milik satu toko. */
export interface MidtransConfig { serverKey: string; isProduction: boolean }

const baseUrl = (cfg: MidtransConfig) => (cfg.isProduction ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com");
const authHeader = (cfg: MidtransConfig) => `Basic ${Buffer.from(`${cfg.serverKey}:`).toString("base64")}`;

async function call<T>(cfg: MidtransConfig, path: string, init?: RequestInit): Promise<{ ok: boolean; data: T | null }> {
  const res = await fetch(`${baseUrl(cfg)}${path}`, {
    ...init,
    headers: { accept: "application/json", "content-type": "application/json", authorization: authHeader(cfg), ...init?.headers },
    signal: AbortSignal.timeout(10_000),
  });
  return { ok: res.ok, data: (await res.json().catch(() => null)) as T | null };
}

/** Buat QRIS dinamis (nominal pas) lewat Core API. order_id = id pesanan kita. */
export async function createQrisCharge(cfg: MidtransConfig, orderId: string, amount: number): Promise<QrisCharge> {
  const { ok, data } = await call<{ status_code?: string; qr_string?: string; expiry_time?: string; status_message?: string }>(cfg, "/v2/charge", {
    method: "POST",
    body: JSON.stringify({
      payment_type: "qris",
      transaction_details: { order_id: orderId, gross_amount: amount },
      qris: { acquirer: "gopay" },
    }),
  });
  if (!ok || !data?.qr_string || !["200", "201"].includes(String(data.status_code))) {
    throw new Error(`Midtrans menolak charge: ${data?.status_message ?? "tanpa pesan"}`);
  }
  return {
    ref: orderId,
    payload: data.qr_string,
    expiresAt: parseMidtransTime(data.expiry_time) ?? new Date(Date.now() + 15 * 60_000).toISOString(),
  };
}

/** Status resmi dari Midtrans. Dipakai sebagai sumber kebenaran, bukan isi notifikasi. */
export async function fetchStatus(cfg: MidtransConfig, orderId: string) {
  const { ok, data } = await call<{ transaction_status?: string; fraud_status?: string; gross_amount?: string; status_code?: string }>(
    cfg, `/v2/${encodeURIComponent(orderId)}/status`,
  );
  if (!data || (!ok && data.status_code !== "404")) throw new Error("Gagal membaca status dari Midtrans.");
  return data;
}

/** Batalkan QR yang belum dibayar (best effort). */
export async function cancelCharge(cfg: MidtransConfig, orderId: string): Promise<void> {
  await call(cfg, `/v2/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
}
