import "server-only";
import type { WaConfig } from "@/lib/tenant-config";

export interface SendResult { status: "sent" | "failed" | "skipped"; detail: string }

/**
 * Kirim WhatsApp memakai pengaturan WA milik toko (diisi di panel platform):
 *  - none: tidak mengirim (hanya dicatat)
 *  - fonnte: layanan gateway Fonnte (token toko)
 *  - webhook: POST JSON {to, message} ke URL webhook toko, cocok untuk menumpang sistem WA yang sudah ada
 */
export async function sendWhatsApp(cfg: WaConfig, phone: string, message: string): Promise<SendResult> {
  try {
    if (cfg.provider === "fonnte") {
      if (!cfg.apiToken) return { status: "failed", detail: "token WA toko kosong" };
      const res = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: { Authorization: cfg.apiToken },
        body: new URLSearchParams({ target: phone, message }),
        signal: AbortSignal.timeout(8000),
      });
      return res.ok ? { status: "sent", detail: "fonnte" } : { status: "failed", detail: `fonnte HTTP ${res.status}` };
    }
    if (cfg.provider === "webhook") {
      if (!cfg.webhookUrl) return { status: "failed", detail: "URL webhook WA toko kosong" };
      const res = await fetch(cfg.webhookUrl, {
        method: "POST",
        headers: { "content-type": "application/json", ...(cfg.webhookSecret ? { authorization: `Bearer ${cfg.webhookSecret}` } : {}) },
        body: JSON.stringify({ to: phone, message }),
        signal: AbortSignal.timeout(8000),
      });
      return res.ok ? { status: "sent", detail: "webhook" } : { status: "failed", detail: `webhook HTTP ${res.status}` };
    }
    return { status: "skipped", detail: "WA tidak aktif untuk toko ini" };
  } catch (e) {
    return { status: "failed", detail: e instanceof Error ? e.message.slice(0, 200) : "error" };
  }
}
