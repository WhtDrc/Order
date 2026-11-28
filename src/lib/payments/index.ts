import "server-only";
import { cancelCharge as midtransCancel, createQrisCharge as midtransCharge, type MidtransConfig, type QrisCharge } from "./midtrans";
import type { PaymentProvider } from "./provider";

export type { QrisCharge, MidtransConfig };

/** Cara bayar milik satu toko: provider aktif + kunci Midtrans tokonya (kalau ada). */
export interface PaymentContext { provider: PaymentProvider; midtrans: MidtransConfig | null }

/** Buat QR pembayaran dinamis untuk satu pesanan sesuai provider toko. */
export async function createQrisCharge(ctx: PaymentContext, orderId: string, amount: number): Promise<QrisCharge> {
  if (ctx.provider === "midtrans") {
    if (!ctx.midtrans) throw new Error("Kunci Midtrans toko belum diisi.");
    return midtransCharge(ctx.midtrans, orderId, amount);
  }
  return { ref: orderId, payload: `MOCK-QRIS|${orderId}|${amount}`, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() };
}

export async function cancelCharge(ctx: PaymentContext, ref: string): Promise<void> {
  if (ctx.provider === "midtrans" && ctx.midtrans) await midtransCancel(ctx.midtrans, ref);
}
