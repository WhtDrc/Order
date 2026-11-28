import { Submit } from "@/components/admin/submit";
import { Check, Field, inputCls } from "@/components/admin/ui";
import { BADGES } from "@/lib/badges";
import type { Category, MenuItem } from "@/lib/types";
import { saveItem } from "@/app/(staff)/admin/menu/actions";

export function ItemForm({ item, categories }: { item?: MenuItem; categories: Category[] }) {
  return (
    <form action={saveItem} className="grid gap-3 sm:grid-cols-2">
      {item && <input type="hidden" name="id" value={item.id} />}
      <Field label="Nama menu"><input name="name" required maxLength={80} defaultValue={item?.name} className={inputCls} /></Field>
      <Field label="Harga (Rp)"><input name="price" type="number" inputMode="numeric" min={0} step={500} required defaultValue={item?.price} className={inputCls} /></Field>
      <Field label="Kategori">
        <select name="category_id" defaultValue={item?.category_id ?? ""} className={inputCls}>
          <option value="">Lainnya</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Label di menu" hint="Tampil sebagai pita kecil di kartu menu">
        <select name="badge" defaultValue={item?.badge ?? ""} className={inputCls}>
          <option value="">Tanpa label</option>
          {Object.entries(BADGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </Field>
      <Field label="Urutan" hint="Angka kecil tampil lebih dulu"><input name="sort_order" type="number" defaultValue={item?.sort_order ?? 0} className={inputCls} /></Field>
      <Field label="Waktu siap (menit)" hint="Dipakai menghitung perkiraan waktu pesanan"><input name="prep_minutes" type="number" inputMode="numeric" min={0} max={240} defaultValue={item?.prep_minutes ?? 5} className={inputCls} /></Field>
      <div className="sm:col-span-2"><Field label="Deskripsi singkat"><input name="description" maxLength={300} defaultValue={item?.description ?? ""} className={inputCls} /></Field></div>
      <Field label="Foto" hint="JPG, PNG, atau WebP, maksimal 2 MB">
        <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={inputCls} />
      </Field>
      <div className="grid content-end">
        <Check name="is_available" label="Tersedia untuk dipesan" defaultChecked={item ? item.is_available : true} />
        {item?.image_url && <Check name="remove_image" label="Hapus foto saat ini" />}
      </div>
      <div className="sm:col-span-2"><Submit>{item ? "Simpan perubahan" : "Tambah menu"}</Submit></div>
    </form>
  );
}
