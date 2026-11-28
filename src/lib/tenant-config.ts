import "server-only";
import type { PaymentContext } from "@/lib/payments";
import { resolveProvider } from "@/lib/payments/provider";
import { decryptSecret } from "@/lib/secrets";
import { createAdminClient } from "@/lib/supabase/admin";

export interface WaConfig {
  provider: "none" | "fonnte" | "webhook";
  apiToken: string | null;
  webhookUrl: string | null;
  webhookSecret: string | null;
}

export interface Integrations {
  midtrans: { serverKey: string; isProduction: boolean } | null;
  wa: WaConfig;
}

const NO_WA: WaConfig = { provider: "none", apiToken: null, webhookUrl: null, webhookSecret: null };

function open(blob: string | null, tenantId: string, label: string): string | null {
  if (!blob) return null;
  try {
    return decryptSecret(blob, tenantId);
  } catch (e) {
    console.error(`[tenant-config] ${label} toko ${tenantId} gagal didekripsi:`, e instanceof Error ? e.message : e);
    return null;
  }
}

/** Kunci rahasia milik SATU toko (Midtrans dan WhatsApp). Hanya server yang boleh memanggil ini. */
export async function loadIntegrations(tenantId: string): Promise<Integrations> {
  const { data } = await createAdminClient()
    .from("tenant_integrations").select("*").eq("tenant_id", tenantId).maybeSingle();
  if (!data) return { midtrans: null, wa: NO_WA };
  const serverKey = open(data.midtrans_server_key_enc, tenantId, "kunci Midtrans");
  return {
    midtrans: serverKey ? { serverKey, isProduction: !!data.midtrans_is_production } : null,
    wa: {
      provider: data.wa_provider ?? "none",
      apiToken: open(data.wa_api_token_enc, tenantId, "token WA"),
      webhookUrl: data.wa_webhook_url ?? null,
      webhookSecret: open(data.wa_webhook_secret_enc, tenantId, "secret webhook WA"),
    },
  };
}

/** Cara bayar toko. Kalau provider tidak diberikan, dibaca dari tabel tenants. */
export async function getPaymentContext(tenantId: string, configuredProvider?: string): Promise<PaymentContext> {
  const admin = createAdminClient();
  let configured = configuredProvider;
  if (configured === undefined) {
    const { data } = await admin.from("tenants").select("payment_provider").eq("id", tenantId).maybeSingle();
    configured = data?.payment_provider ?? "manual";
  }
  const provider = resolveProvider(configured);
  if (provider !== "midtrans") return { provider, midtrans: null };
  return { provider, midtrans: (await loadIntegrations(tenantId)).midtrans };
}
