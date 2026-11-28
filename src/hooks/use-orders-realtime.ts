"use client";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

export type NewOrderKind = "cash" | "paid";
interface Handlers { tenantId: string; onChange: () => void; onNewOrder?: (kind: NewOrderKind) => void }

interface OrderRow { status?: string; payment_method?: string | null }

/**
 * Berlangganan perubahan tabel orders (RLS tetap berlaku). Polling 30 detik sebagai cadangan.
 * onNewOrder: "cash" = pesanan tunai baru (kasir perlu menagih), "paid" = pesanan baru lunas
 * (masuk dapur, termasuk QRIS yang terdeteksi otomatis). Pesanan QRIS yang baru dibuat belum bunyi.
 */
export function useOrdersRealtime({ tenantId, onChange, onNewOrder }: Handlers) {
  const handlers = useRef({ onChange, onNewOrder });
  useEffect(() => {
    handlers.current = { onChange, onNewOrder };
  });

  useEffect(() => {
    const supabase = createClient();
    let debounce: ReturnType<typeof setTimeout> | undefined;

    const channel = supabase
      .channel(`staff-orders-${tenantId}`)
      // Filter toko: server hanya mengirim perubahan toko ini (RLS tetap berlaku sebagai pengaman).
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `tenant_id=eq.${tenantId}` }, (payload) => {
        const row = payload.new as OrderRow;
        if (payload.eventType === "INSERT" && row.payment_method === "cash") handlers.current.onNewOrder?.("cash");
        if (payload.eventType === "UPDATE" && row.status === "preparing") handlers.current.onNewOrder?.("paid");
        clearTimeout(debounce);
        debounce = setTimeout(() => handlers.current.onChange(), 500);
      })
      .subscribe();

    const poll = setInterval(() => { if (!document.hidden) handlers.current.onChange(); }, 30_000);
    return () => {
      clearTimeout(debounce);
      clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [tenantId]);
}
