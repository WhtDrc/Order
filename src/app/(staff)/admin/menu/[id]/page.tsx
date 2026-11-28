import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ItemForm } from "@/components/admin/item-form";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Check, Field, Notice, PageTitle, Panel, inputCls, type Search } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { fetchMenu } from "@/lib/menu";
import { createClient } from "@/lib/supabase/server";
import type { Category, MenuItem } from "@/lib/types";
import { deleteGroup, deleteItem, deleteOption, saveGroup, saveOption } from "../actions";

export const metadata: Metadata = { title: "Edit menu" };

export default async function EditItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const staff = await requireStaff(["owner"]);
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { items } = await fetchMenu(supabase, staff.tenantId);
  const item = items.find((i) => i.id === id) as MenuItem | undefined;
  if (!item) notFound();
  const { data: cats } = await supabase.from("categories").select("*").order("sort_order");

  return (
    <>
      <Link href="/admin/menu" className="mb-3 inline-block text-sm font-bold text-muted underline">Kembali ke daftar menu</Link>
      <PageTitle title={item.name} />
      <Notice {...sp} />
      <div className="grid gap-5">
        <Panel title="Detail menu"><ItemForm item={item} categories={(cats ?? []) as Category[]} /></Panel>

        <Panel title="Varian dan topping">
          <p className="mb-4 text-sm text-muted">Opsional. Contoh: grup Ukuran (wajib, pilih satu) dan grup Topping (boleh banyak, berbayar). Kalau tidak diisi, menu langsung masuk keranjang.</p>
          <div className="grid gap-4">
            {item.option_groups.map((g) => (
              <div key={g.id} className="rounded-2xl border border-line p-3">
                <form action={saveGroup} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={g.id} /><input type="hidden" name="item_id" value={item.id} />
                  <div className="min-w-36 flex-1"><Field label="Nama grup"><input name="name" defaultValue={g.name} required maxLength={40} className={inputCls} /></Field></div>
                  <div className="w-20"><Field label="Urutan"><input name="sort_order" type="number" defaultValue={g.sort_order} className={inputCls} /></Field></div>
                  <Check name="is_required" label="Wajib" defaultChecked={g.is_required} />
                  <Check name="allow_multiple" label="Boleh banyak" defaultChecked={g.allow_multiple} />
                  <Submit size="sm">Simpan</Submit>
                </form>
                <form action={deleteGroup} className="mt-2">
                  <input type="hidden" name="id" value={g.id} /><input type="hidden" name="item_id" value={item.id} />
                  <ConfirmSubmit message={`Hapus grup ${g.name} beserta pilihannya?`}>Hapus grup</ConfirmSubmit>
                </form>

                <ul className="mt-3 grid gap-2 border-t border-line pt-3">
                  {g.options.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-end gap-2">
                      <form action={saveOption} className="flex flex-1 flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={o.id} /><input type="hidden" name="group_id" value={g.id} /><input type="hidden" name="item_id" value={item.id} />
                        <div className="min-w-32 flex-1"><Field label="Pilihan"><input name="name" defaultValue={o.name} required maxLength={40} className={inputCls} /></Field></div>
                        <div className="w-28"><Field label="Tambah harga"><input name="price_delta" type="number" min={0} step={500} defaultValue={o.price_delta} className={inputCls} /></Field></div>
                        <input type="hidden" name="sort_order" value={o.sort_order} />
                        <Check name="is_available" label="Tersedia" defaultChecked={o.is_available} />
                        <Submit size="sm">Simpan</Submit>
                      </form>
                      <form action={deleteOption}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="item_id" value={item.id} /><ConfirmSubmit message={`Hapus pilihan ${o.name}?`}>Hapus</ConfirmSubmit></form>
                    </li>
                  ))}
                </ul>
                <form action={saveOption} className="mt-3 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="group_id" value={g.id} /><input type="hidden" name="item_id" value={item.id} />
                  <input type="hidden" name="sort_order" value={g.options.length + 1} />
                  <div className="min-w-32 flex-1"><Field label="Pilihan baru"><input name="name" required maxLength={40} className={inputCls} placeholder="mis. Large" /></Field></div>
                  <div className="w-28"><Field label="Tambah harga"><input name="price_delta" type="number" min={0} step={500} defaultValue={0} className={inputCls} /></Field></div>
                  <Submit variant="outline" size="sm">Tambah pilihan</Submit>
                </form>
              </div>
            ))}
          </div>

          <form action={saveGroup} className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-4">
            <input type="hidden" name="item_id" value={item.id} />
            <input type="hidden" name="sort_order" value={item.option_groups.length + 1} />
            <div className="min-w-36 flex-1"><Field label="Grup baru"><input name="name" required maxLength={40} className={inputCls} placeholder="mis. Ukuran atau Topping" /></Field></div>
            <Check name="is_required" label="Wajib" />
            <Check name="allow_multiple" label="Boleh banyak" />
            <Submit>Tambah grup</Submit>
          </form>
        </Panel>

        <Panel title="Hapus menu">
          <form action={deleteItem}>
            <input type="hidden" name="id" value={item.id} />
            <ConfirmSubmit message={`Hapus ${item.name}? Riwayat pesanan lama tetap aman.`}>Hapus menu ini</ConfirmSubmit>
          </form>
        </Panel>
      </div>
    </>
  );
}
