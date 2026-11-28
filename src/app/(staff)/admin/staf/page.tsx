import type { Metadata } from "next";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { createStaff, resetStaffPassword, setStaffActive, setStaffRole } from "./actions";

export const metadata: Metadata = { title: "Staf" };

interface Profile { id: string; username: string; full_name: string; role: Role; is_active: boolean }

export default async function StaffAdminPage({ searchParams }: { searchParams: Search }) {
  const me = await requireStaff(["owner"]);
  const sp = await searchParams;
  const { data } = await (await createClient()).from("profiles").select("*").order("created_at");
  const staff = (data ?? []) as Profile[];

  return (
    <>
      <PageTitle title="Staf" hint="Staf login dengan username dan password. Reset password dilakukan oleh owner." />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Tambah staf">
          <form action={createStaff} className="grid gap-3 sm:grid-cols-2">
            <Field label="Nama lengkap"><input name="full_name" required maxLength={60} className={inputCls} /></Field>
            <Field label="Username" hint="Huruf kecil, angka, titik, garis bawah"><input name="username" required minLength={3} maxLength={24} autoCapitalize="none" autoCorrect="off" className={inputCls} /></Field>
            <Field label="Role">
              <select name="role" defaultValue="kasir" className={inputCls}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
            </Field>
            <Field label="Password awal" hint="Minimal 8 karakter"><input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputCls} /></Field>
            <div className="sm:col-span-2"><Submit>Buat akun</Submit></div>
          </form>
        </Panel>

        <Panel title="Daftar staf">
          <ul>
            {staff.map((s) => (
              <li key={s.id} className="border-b border-line py-4 last:border-0">
                <p className="font-bold">{s.full_name} <span className="font-normal text-muted">@{s.username}</span>{s.id === me.id && <span className="ml-2 text-xs text-gold">kamu</span>}{!s.is_active && <span className="ml-2 text-sm text-danger">nonaktif</span>}</p>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <form action={setStaffRole} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <select name="role" defaultValue={s.role} disabled={s.id === me.id} aria-label="Role" className={`${inputCls} w-auto`}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                    <Submit variant="outline" size="sm" disabled={s.id === me.id}>Ubah role</Submit>
                  </form>
                  <form action={resetStaffPassword} className="flex items-end gap-2">
                    <input type="hidden" name="id" value={s.id} />
                    <input name="password" type="password" required minLength={8} maxLength={72} placeholder="Password baru" autoComplete="new-password" aria-label="Password baru" className={`${inputCls} w-44`} />
                    <Submit variant="outline" size="sm">Ganti password</Submit>
                  </form>
                  <form action={setStaffActive}>
                    <input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={s.is_active ? "0" : "1"} />
                    {s.is_active ? <ConfirmSubmit message={`Nonaktifkan ${s.full_name}?`} disabled={s.id === me.id}>Nonaktifkan</ConfirmSubmit> : <Submit variant="outline" size="sm">Aktifkan</Submit>}
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
