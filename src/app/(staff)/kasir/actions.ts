"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getStaff } from "@/lib/auth/session";
import { CANCEL_REASONS, CAN_HANDLE_PAYMENT } from "@/lib/constants";
import { confirmPayment, releaseCharge } from "@/lib/confirm-payment";
import { notifyOrder } from "@/lib/notify-order";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";

// Aksi berjalan dengan sesi staf (tunduk RLS) dan dijaga lagi oleh trigger guard_order_update di database.
// Menandai lunas lewat confirmPayment (satu jalur dengan webhook gateway).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INVALID: ActionResult = { ok: false, error: "Data tidak valid." };
const FORBIDDEN: ActionResult = { ok: false, error: "Kamu tidak punya akses untuk aksi ini." };
const STALE: ActionResult = { ok: false, error: "Pesanan sudah berubah. Layar diperbarui." };

async function authorize(paymentOnly: boolean) {
  const staff = await getStaff();
  if (!staff) return null;
  if (paymentOnly && !CAN_HANDLE_PAYMENT.includes(staff.role)) return null;
  return staff;
}

function finish(error: { message: string } | null, row: unknown): ActionResult {
  revalidatePath("/kasir");
  if (error) {
    console.error("[kasir] update gagal:", error.message);
    return { ok: false, error: "Gagal menyimpan. Coba lagi." };
  }
  return row ? { ok: true } : STALE;
}

export async function markPaid(orderId: string): Promise<ActionResult> {
  if (!UUID.test(orderId)) return INVALID;
  const staff = await authorize(true);
  if (!staff) return FORBIDDEN;

  const result = await confirmPayment(orderId, "manual", staff.tenantId, { id: staff.id, name: `${staff.full_name} (${staff.role})` });
  revalidatePath("/kasir");
  return result.ok ? { ok: true } : { ok: false, error: result.error };
}

export async function advanceKitchen(orderId: string, to: "ready" | "completed"): Promise<ActionResult> {
  if (!UUID.test(orderId) || (to !== "ready" && to !== "completed")) return INVALID;
  if (!(await authorize(false))) return FORBIDDEN;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders").update({ status: to })
    .eq("id", orderId).eq("status", to === "ready" ? "preparing" : "ready")
    .select("id").maybeSingle();
  if (data && to === "ready") after(() => notifyOrder(orderId, "ready")); // struk sudah terkirim saat lunas
  return finish(error, data);
}

export async function cancelOrder(orderId: string, reason: string): Promise<ActionResult> {
  if (!UUID.test(orderId) || !(CANCEL_REASONS as readonly string[]).includes(reason)) return INVALID;
  const staff = await authorize(true);
  if (!staff) return FORBIDDEN;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders").update({ status: "cancelled", cancel_reason: reason })
    .eq("id", orderId).in("status", ["awaiting_payment", "preparing", "ready"])
    .select("id").maybeSingle();
  if (data) after(() => releaseCharge(orderId, staff.tenantId)); // hanya membatalkan QR yang belum dibayar
  return finish(error, data);
}
