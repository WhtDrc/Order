"use server";

import { isBadge } from "@/lib/badges";
import { redirect } from "next/navigation";
import { done, fail, flag, int, str, uploadImage } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const BACK = "/admin/menu";
const UUID = /^[0-9a-f-]{36}$/i;

export async function saveCategory(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id"), name = str(fd, "name");
  if (!name || name.length > 40) fail(BACK, "Nama kategori 1-40 karakter.");
  const supabase = await createClient();
  const row = { name, sort_order: int(fd, "sort_order"), is_active: id ? flag(fd, "is_active") : true };
  const { error } = id ? await supabase.from("categories").update(row).eq("id", id) : await supabase.from("categories").insert(row);
  if (error) fail(BACK, "Gagal menyimpan kategori.");
  done(BACK, "Kategori tersimpan.");
}

export async function deleteCategory(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("categories").delete().eq("id", id);
  if (error) fail(BACK, "Gagal menghapus kategori.");
  done(BACK, "Kategori dihapus. Menu di dalamnya pindah ke Lainnya.");
}

export async function saveItem(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const id = str(fd, "id");
  const back = id ? `${BACK}/${id}` : BACK;
  const name = str(fd, "name"), price = int(fd, "price");
  if (!name || name.length > 80 || price < 0 || price > 10_000_000) fail(back, "Nama atau harga tidak valid.");

  const supabase = await createClient();
  const row: Record<string, unknown> = {
    name, price, description: str(fd, "description").slice(0, 300) || null,
    category_id: UUID.test(str(fd, "category_id")) ? str(fd, "category_id") : null,
    sort_order: int(fd, "sort_order"), is_available: flag(fd, "is_available"),
    badge: isBadge(str(fd, "badge")) ? str(fd, "badge") : null,
    prep_minutes: str(fd, "prep_minutes") === "" ? 5 : Math.min(240, Math.max(0, int(fd, "prep_minutes"))),
  };
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const up = await uploadImage(supabase, "menu", file, staff.tenantId);
    if (!up.ok) fail(back, up.error);
    row.image_url = up.url;
  } else if (flag(fd, "remove_image")) {
    row.image_url = null;
  }

  if (id) {
    const { error } = await supabase.from("menu_items").update(row).eq("id", id);
    if (error) fail(back, "Gagal menyimpan menu.");
    done(back, "Menu tersimpan.");
  }
  const { data, error } = await supabase.from("menu_items").insert(row).select("id").single();
  if (error || !data) fail(BACK, "Gagal menambah menu.");
  redirect(`${BACK}/${data.id}?ok=${encodeURIComponent("Menu dibuat. Tambahkan varian atau topping kalau perlu.")}`);
}

export async function toggleItem(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("menu_items").update({ is_available: flag(fd, "is_available") }).eq("id", id);
  if (error) fail(BACK, "Gagal mengubah ketersediaan.");
  done(BACK, "Ketersediaan diubah.");
}

export async function deleteItem(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("menu_items").delete().eq("id", id);
  if (error) fail(BACK, "Gagal menghapus menu.");
  done(BACK, "Menu dihapus.");
}

export async function saveGroup(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id"), itemId = str(fd, "item_id"), name = str(fd, "name");
  const back = `${BACK}/${itemId}`;
  if (!UUID.test(itemId) || !name || name.length > 40) fail(BACK, "Data tidak valid.");
  const supabase = await createClient();
  const row = { name, is_required: flag(fd, "is_required"), allow_multiple: flag(fd, "allow_multiple"), sort_order: int(fd, "sort_order") };
  const { error } = id
    ? await supabase.from("option_groups").update(row).eq("id", id)
    : await supabase.from("option_groups").insert({ ...row, menu_item_id: itemId });
  if (error) fail(back, "Gagal menyimpan grup pilihan.");
  done(back, "Grup pilihan tersimpan.");
}

export async function deleteGroup(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id"), itemId = str(fd, "item_id");
  if (!UUID.test(id) || !UUID.test(itemId)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("option_groups").delete().eq("id", id);
  if (error) fail(`${BACK}/${itemId}`, "Gagal menghapus grup.");
  done(`${BACK}/${itemId}`, "Grup dihapus.");
}

export async function saveOption(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id"), groupId = str(fd, "group_id"), itemId = str(fd, "item_id"), name = str(fd, "name");
  const back = `${BACK}/${itemId}`;
  const delta = int(fd, "price_delta");
  if (!UUID.test(groupId) || !UUID.test(itemId) || !name || name.length > 40 || delta < 0 || delta > 1_000_000) fail(BACK, "Data tidak valid.");
  const supabase = await createClient();
  const row = { name, price_delta: delta, is_available: id ? flag(fd, "is_available") : true, sort_order: int(fd, "sort_order") };
  const { error } = id
    ? await supabase.from("options").update(row).eq("id", id)
    : await supabase.from("options").insert({ ...row, group_id: groupId });
  if (error) fail(back, "Gagal menyimpan pilihan.");
  done(back, "Pilihan tersimpan.");
}

export async function deleteOption(fd: FormData) {
  await requireStaff(["owner"]);
  const id = str(fd, "id"), itemId = str(fd, "item_id");
  if (!UUID.test(id) || !UUID.test(itemId)) fail(BACK, "Data tidak valid.");
  const { error } = await (await createClient()).from("options").delete().eq("id", id);
  if (error) fail(`${BACK}/${itemId}`, "Gagal menghapus pilihan.");
  done(`${BACK}/${itemId}`, "Pilihan dihapus.");
}
