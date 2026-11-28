import { cache } from "react";
import { isDynamicQris, resolveProvider } from "@/lib/payments/provider";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTenant, type Tenant } from "@/lib/tenant";
import { ttlCached } from "@/lib/ttl-cache";

export interface StoreSettings {
  name: string; tagline: string | null; logo_url: string | null; primary_color: string;
  address: string | null; phone: string | null; tax_percent: number; service_percent: number;
  qris_image_url: string | null; accept_cash: boolean; accept_qris: boolean; accept_takeaway: boolean;
  is_open: boolean; closed_message: string; po_closed_message: string; receipt_footer: string;
  kitchen_slots: number; qris_dynamic: boolean;
}

export const DEFAULT_STORE: StoreSettings = {
  name: "Q-Order", tagline: null, logo_url: null, primary_color: "#17382d", address: null, phone: null,
  tax_percent: 0, service_percent: 0, qris_image_url: null, accept_cash: true, accept_qris: true,
  accept_takeaway: true, is_open: true, closed_message: "Mohon maaf, toko sedang tutup.",
  po_closed_message: "Mohon maaf, masa PO telah habis. Jika ingin memesan dapat datang ke stand.",
  receipt_footer: "Terima kasih sudah memesan!", kitchen_slots: 2, qris_dynamic: false,
};

async function loadSettings(tenant: Tenant): Promise<StoreSettings> {
  const { data, error } = await createAdminClient().from("store_settings").select("*").eq("tenant_id", tenant.id).maybeSingle();
  if (error) throw error; // jangan di-cache saat database bermasalah
  const dynamic = isDynamicQris(resolveProvider(tenant.payment_provider));
  if (!data) return { ...DEFAULT_STORE, name: tenant.name, qris_dynamic: dynamic };
  return {
    ...DEFAULT_STORE,
    ...data,
    name: data.name || DEFAULT_STORE.name,
    tax_percent: Number(data.tax_percent),
    service_percent: Number(data.service_percent),
    kitchen_slots: Number(data.kitchen_slots ?? 2),
    qris_dynamic: dynamic,
    primary_color: /^#[0-9a-f]{6}$/i.test(data.primary_color) ? data.primary_color : DEFAULT_STORE.primary_color,
  };
}

/**
 * Pengaturan toko untuk alamat yang sedang dibuka. Angka dan warna divalidasi supaya aman dipakai di UI dan CSS.
 * Di-cache 15 detik per toko (perubahan dari Admin terlihat pelanggan paling lama 15 detik).
 */
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const tenant = await getTenant();
  if (!tenant) return DEFAULT_STORE; // domain utama atau toko tidak ada
  try {
    return await ttlCached(`store:${tenant.id}:${tenant.payment_provider}`, 15_000, () => loadSettings(tenant));
  } catch {
    return DEFAULT_STORE;
  }
});
