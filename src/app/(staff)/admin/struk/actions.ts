"use server";

import { done, fail, str } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { notifyOrder } from "@/lib/notify-order";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Catatan manual. Nama pelaku diisi database dari akun yang login. Riwayat tidak bisa diubah atau dihapus.
export async function addNote(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const id = str(fd, "id");
  const text = str(fd, "text");
  const back = `/admin/struk/${id}`;
  if (!UUID.test(id)) fail("/admin/struk", "Data tidak valid.");
  if (!text || text.length > 300) fail(back, "Catatan wajib diisi, maksimal 300 karakter.");

  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("id").eq("id", id).maybeSingle(); // RLS: hanya toko sendiri
  if (!order) fail("/admin/struk", "Pesanan tidak ditemukan.");
  const { error } = await supabase.from("order_events").insert({ tenant_id: staff.tenantId, order_id: id, kind: "note", detail: text });
  if (error) fail(back, "Gagal menyimpan catatan.");
  done(back, "Catatan disimpan.");
}

export async function resendReceipt(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  const back = `/admin/struk/${id}`;
  if (!UUID.test(id)) fail("/admin/struk", "Data tidak valid.");

  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("id, payment_status, customer_phone").eq("id", id).maybeSingle(); // RLS: hanya toko sendiri
  if (!order) fail("/admin/struk", "Pesanan tidak ditemukan.");
  if (order.payment_status !== "paid") fail(back, "Pesanan belum lunas.");
  if (!order.customer_phone) fail(back, "Pelanggan tidak mengisi nomor WhatsApp.");

  await notifyOrder(id, "receipt"); // hasilnya (terkirim/gagal) tercatat di catatan perubahan
  done(back, "Permintaan kirim ulang diproses. Lihat hasilnya di catatan perubahan.");
}
