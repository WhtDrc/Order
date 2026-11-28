"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { done, fail, str } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { USERNAME_RE, normalizeUsername, usernameToEmail } from "@/lib/auth/username";
import { ROLES, type Role } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireTenant } from "@/lib/tenant";

const BACK = "/admin/staf";
const UUID = /^[0-9a-f-]{36}$/i;
const isRole = (v: string): v is Role => (ROLES as readonly string[]).includes(v);

// Kelola staf memakai service role (melewati RLS), jadi setiap aksi WAJIB diawali requireStaff(["owner"])
// dan SEMUA query dibatasi ke toko milik owner yang login (me.tenantId).

async function otherActiveOwners(admin: SupabaseClient, exceptId: string, tenantId: string) {
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId).eq("role", "owner").eq("is_active", true).neq("id", exceptId);
  return count ?? 0;
}

export async function createStaff(fd: FormData) {
  const me = await requireStaff(["owner"]);
  const tenant = await requireTenant();
  const username = normalizeUsername(str(fd, "username"));
  const fullName = str(fd, "full_name");
  const role = str(fd, "role");
  const password = String(fd.get("password") ?? "");
  if (!USERNAME_RE.test(username)) fail(BACK, "Username 3-24 karakter: huruf kecil, angka, titik, atau garis bawah.");
  if (!fullName || fullName.length > 60) fail(BACK, "Nama lengkap 1-60 karakter.");
  if (!isRole(role)) fail(BACK, "Role tidak valid.");
  if (password.length < 8 || password.length > 72) fail(BACK, "Password 8-72 karakter.");

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email: usernameToEmail(username, tenant.slug), password, email_confirm: true });
  if (error || !data.user) fail(BACK, /already|registered/i.test(error?.message ?? "") ? "Username sudah dipakai." : "Gagal membuat akun.");

  const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id, tenant_id: me.tenantId, username, full_name: fullName, role });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id); // rollback supaya tidak ada akun yatim
    fail(BACK, "Gagal membuat profil staf.");
  }
  done(BACK, `Akun ${username} dibuat.`);
}

export async function setStaffActive(fd: FormData) {
  const me = await requireStaff(["owner"]);
  const id = str(fd, "id");
  const active = str(fd, "active") === "1";
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  if (!active && id === me.id) fail(BACK, "Kamu tidak bisa menonaktifkan akunmu sendiri.");

  const admin = createAdminClient();
  if (!active) {
    const { data: target } = await admin.from("profiles").select("role").eq("id", id).eq("tenant_id", me.tenantId).maybeSingle();
    if (target?.role === "owner" && (await otherActiveOwners(admin, id, me.tenantId)) === 0) fail(BACK, "Harus ada minimal satu owner aktif.");
  }
  const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", id).eq("tenant_id", me.tenantId);
  if (error) fail(BACK, "Gagal mengubah status akun.");
  done(BACK, active ? "Akun diaktifkan." : "Akun dinonaktifkan.");
}

export async function setStaffRole(fd: FormData) {
  const me = await requireStaff(["owner"]);
  const id = str(fd, "id");
  const role = str(fd, "role");
  if (!UUID.test(id) || !isRole(role)) fail(BACK, "Data tidak valid.");
  if (id === me.id) fail(BACK, "Kamu tidak bisa mengubah role akunmu sendiri.");

  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("role").eq("id", id).eq("tenant_id", me.tenantId).maybeSingle();
  if (!target) fail(BACK, "Staf tidak ditemukan.");
  if (target.role === "owner" && role !== "owner" && (await otherActiveOwners(admin, id, me.tenantId)) === 0) fail(BACK, "Harus ada minimal satu owner aktif.");
  const { error } = await admin.from("profiles").update({ role }).eq("id", id).eq("tenant_id", me.tenantId);
  if (error) fail(BACK, "Gagal mengubah role.");
  done(BACK, "Role diubah.");
}

export async function resetStaffPassword(fd: FormData) {
  const me = await requireStaff(["owner"]);
  const id = str(fd, "id");
  const password = String(fd.get("password") ?? "");
  if (!UUID.test(id)) fail(BACK, "Data tidak valid.");
  if (password.length < 8 || password.length > 72) fail(BACK, "Password 8-72 karakter.");
  const admin = createAdminClient();
  // Akun harus milik toko ini. Tanpa cek ini, owner toko lain bisa mereset password akun yang bukan miliknya.
  const { data: target } = await admin.from("profiles").select("id").eq("id", id).eq("tenant_id", me.tenantId).maybeSingle();
  if (!target) fail(BACK, "Staf tidak ditemukan.");
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) fail(BACK, "Gagal mengganti password.");
  done(BACK, "Password diganti.");
}
