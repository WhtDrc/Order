export type PaymentProvider = "manual" | "midtrans" | "mock";

/**
 * manual   : QRIS statis toko, kasir menandai lunas sendiri.
 * midtrans : QRIS dinamis lewat akun Midtrans MILIK TOKO itu (kunci disimpan per toko), lunas otomatis lewat webhook.
 * mock     : tiruan untuk uji lokal. Hanya aktif kalau env PAYMENT_PROVIDER=mock DAN bukan production.
 */
export function resolveProvider(configured: string | null | undefined): PaymentProvider {
  if (process.env.PAYMENT_PROVIDER === "mock" && process.env.NODE_ENV !== "production") return "mock";
  return configured === "midtrans" ? "midtrans" : "manual";
}

export const isDynamicQris = (provider: PaymentProvider) => provider !== "manual";
