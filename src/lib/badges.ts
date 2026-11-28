/** Label kecil di kartu menu. Disimpan sebagai kode, ditampilkan sebagai teks. */
export const BADGES = { best: "Terlaris", new: "Baru", spicy: "Pedas", veg: "Vegetarian", promo: "Promo" } as const;
export type BadgeId = keyof typeof BADGES;
export const isBadge = (v: unknown): v is BadgeId => typeof v === "string" && v in BADGES;
