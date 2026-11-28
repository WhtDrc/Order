"use server";

import { done, fail, int, str } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { localToISO } from "@/lib/time";

const BACK = "/admin/po";
const UUID = /^[0-9a-f-]{36}$/i;

export async function createPeriod(fd: FormData) {
  await requireStaff(["owner"]);
  const name = str(fd, "name");
  const opens = localToISO(str(fd, "opens_at"));
  const closes = localToISO(str(fd, "closes_at"));
  const pickup = str(fd, "pickup_date");
  const quota = int(fd, "quota");
  if (!name || name.length > 60) fail(BACK, "Nama PO 1-60 karakter.");
  if (!opens || !closes || new Date(closes) <= new Date(opens)) fail(BACK, "Waktu tutup harus setelah waktu buka.");
  if (pickup && !/^\d{4}-\d{2}-\d{2}$/.test(pickup)) fail(BACK, "Tanggal pengambilan tidak valid.");

  const { error } = await (await createClient()).from("po_periods").insert({
    name, opens_at: opens, closes_at: closes, pickup_date: pickup || null, quota: quota > 0 ? quota : null,
  });
  if (error) fail(BACK, "Gagal membuat periode PO.");
  done(BACK, "Periode PO dibuat.");
}

export async function setPeriodClosed(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("po_periods").update({ is_closed_manually: str(fd, "closed") === "1" }).eq("id", id);
  if (error) fail(BACK, "Gagal mengubah periode.");
  done(BACK, "Status PO diubah.");
}

export async function deletePeriod(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("po_periods").delete().eq("id", id);
  if (error) fail(BACK, "Gagal menghapus periode.");
  done(BACK, "Periode dihapus.");
}
