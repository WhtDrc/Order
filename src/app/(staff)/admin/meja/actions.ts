"use server";

import { done, fail, flag, str } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const BACK = "/admin/meja";
const UUID = /^[0-9a-f-]{36}$/i;

export async function createTable(fd: FormData) {
  await requireStaff(["owner"]);
  const label = str(fd, "label");
  if (!label || label.length > 20) fail(BACK, "Nama meja 1-20 karakter.");
  const { error } = await (await createClient()).from("dining_tables").insert({ label });
  if (error) fail(BACK, error.code === "23505" ? "Nama meja sudah ada." : "Gagal menambah meja.");
  done(BACK, "Meja ditambahkan.");
}

export async function toggleTable(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("dining_tables").update({ is_active: flag(fd, "is_active") }).eq("id", id);
  if (error) fail(BACK, "Gagal mengubah meja.");
  done(BACK, "Status meja diubah.");
}

/** Token baru membuat QR lama tidak berlaku lagi (berguna kalau QR bocor atau disalahgunakan). */
export async function regenerateTable(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const token = crypto.randomUUID().replaceAll("-", "");
  const { error } = await (await createClient()).from("dining_tables").update({ token }).eq("id", id);
  if (error) fail(BACK, "Gagal membuat QR baru.");
  done(BACK, "QR baru dibuat. Cetak ulang QR meja ini.");
}

export async function deleteTable(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("dining_tables").delete().eq("id", id);
  if (error) fail(BACK, "Gagal menghapus meja.");
  done(BACK, "Meja dihapus.");
}
