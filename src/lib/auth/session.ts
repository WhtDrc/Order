import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { ROLES, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { getTenant } from "@/lib/tenant";

export interface Staff { id: string; username: string; full_name: string; role: Role; tenantId: string }

/** Staf yang sedang login dan aktif, atau null. Di-cache per request. */
export const getStaff = cache(async (): Promise<Staff | null> => {
  const tenant = await getTenant();
  if (!tenant) return null; // area staf hanya bisa dibuka lewat alamat toko
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("id, username, full_name, role, is_active, tenant_id").eq("id", user.id).maybeSingle();
  // Sesi milik toko lain ditolak walau akunnya valid.
  if (!data || !data.is_active || data.tenant_id !== tenant.id) return null;
  return { id: data.id, username: data.username, full_name: data.full_name, role: data.role as Role, tenantId: data.tenant_id };
});

/** Redirect ke login kalau belum masuk, 404 kalau role tidak cocok. */
export async function requireStaff(allowed: readonly Role[] = ROLES): Promise<Staff> {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  if (!allowed.includes(staff.role)) notFound();
  return staff;
}
