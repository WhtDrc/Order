export const ROLES = ["owner", "kasir", "dapur"] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = ["awaiting_payment", "preparing", "ready", "completed", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ACTIVE_STATUSES: readonly OrderStatus[] = ["awaiting_payment", "preparing", "ready"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_payment: "Menunggu pembayaran",
  preparing: "Sedang disiapkan",
  ready: "Siap diambil",
  completed: "Selesai",
  cancelled: "Dibatalkan",
};

export const PAYMENT_LABEL = { cash: "Tunai", qris: "QRIS" } as const;
export const ORDER_TYPE_LABEL = { dine_in: "Makan di sini", takeaway: "Bawa pulang", preorder: "Pre-order" } as const;
export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", kasir: "Kasir", dapur: "Dapur" };

/** Role yang boleh menerima pembayaran dan membatalkan pesanan. */
export const CAN_HANDLE_PAYMENT: readonly Role[] = ["owner", "kasir"];
export const PAYMENT_WAIT_WARN_MINUTES = 5;

export const CANCEL_REASONS = [
  "Pelanggan membatalkan",
  "Menu habis",
  "Pembayaran tidak masuk",
  "Salah pesan",
] as const;
