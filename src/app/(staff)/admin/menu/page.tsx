import type { Metadata } from "next";
import Link from "next/link";
import { ItemForm } from "@/components/admin/item-form";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Check, Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { formatRupiah } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Category, MenuItem } from "@/lib/types";
import { deleteCategory, saveCategory, toggleItem } from "./actions";

export const metadata: Metadata = { title: "Menu" };

export default async function MenuAdminPage({ searchParams }: { searchParams: Search }) {
  await requireStaff(["owner"]);
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: cats }, { data: rows }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("menu_items").select("*, option_groups(id)").order("sort_order"),
  ]);
  const categories = (cats ?? []) as Category[];
  const items = (rows ?? []) as unknown as (MenuItem & { option_groups: { id: string }[] })[];
  const groups = [...categories.map((c) => ({ id: c.id as string | null, name: c.name })), { id: null, name: "Lainnya" }];

  return (
    <>
      <PageTitle title="Menu" hint="Atur kategori, menu, foto, serta varian dan topping." />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Kategori">
          <ul className="grid gap-2">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-end gap-2 border-b border-line pb-3">
                <form action={saveCategory} className="flex flex-1 flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <div className="min-w-40 flex-1"><Field label="Nama"><input name="name" defaultValue={c.name} required maxLength={40} className={inputCls} /></Field></div>
                  <div className="w-24"><Field label="Urutan"><input name="sort_order" type="number" defaultValue={c.sort_order} className={inputCls} /></Field></div>
                  <Check name="is_active" label="Tampil" defaultChecked={c.is_active} />
                  <Submit size="sm">Simpan</Submit>
                </form>
                <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><ConfirmSubmit message={`Hapus kategori ${c.name}? Menu di dalamnya pindah ke Lainnya.`}>Hapus</ConfirmSubmit></form>
              </li>
            ))}
          </ul>
          <form action={saveCategory} className="mt-4 flex flex-wrap items-end gap-2">
            <div className="min-w-40 flex-1"><Field label="Kategori baru"><input name="name" required maxLength={40} className={inputCls} placeholder="mis. Camilan" /></Field></div>
            <div className="w-24"><Field label="Urutan"><input name="sort_order" type="number" defaultValue={categories.length + 1} className={inputCls} /></Field></div>
            <Submit>Tambah</Submit>
          </form>
        </Panel>

        <Panel title="Daftar menu">
          {groups.map((g) => {
            const list = items.filter((i) => (g.id ? i.category_id === g.id : !i.category_id));
            if (list.length === 0) return null;
            return (
              <div key={g.id ?? "none"} className="mb-5 last:mb-0">
                <h3 className="mb-1 text-lg font-semibold text-gold">{g.name}</h3>
                <ul>
                  {list.map((i) => (
                    <li key={i.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3">
                      {i.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={i.image_url} alt="" className="size-12 rounded-xl object-cover" />
                      ) : (
                        <span className="grid size-12 place-items-center rounded-xl bg-champagne/25 font-display text-lg font-semibold text-gold">{i.name.slice(0, 1)}</span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{i.name}{!i.is_available && <span className="ml-2 text-sm font-normal text-danger">habis</span>}</p>
                        <p className="text-sm text-muted">{formatRupiah(i.price)}{i.option_groups.length > 0 && `, ${i.option_groups.length} grup pilihan`}</p>
                      </div>
                      <form action={toggleItem}>
                        <input type="hidden" name="id" value={i.id} />
                        {!i.is_available && <input type="hidden" name="is_available" value="on" />}
                        <Submit variant="outline" size="sm">{i.is_available ? "Tandai habis" : "Tersedia lagi"}</Submit>
                      </form>
                      <Link href={`/admin/menu/${i.id}`} className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-bold">Edit</Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {items.length === 0 && <p className="text-muted">Belum ada menu. Tambahkan lewat form di bawah.</p>}
        </Panel>

        <Panel title="Tambah menu"><ItemForm categories={categories} /></Panel>
      </div>
    </>
  );
}
