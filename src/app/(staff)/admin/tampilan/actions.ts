"use server";

import { redirect } from "next/navigation";
import { done, fail, flag, str, uploadImage } from "@/lib/admin";
import { requireStaff } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { LIMITS, PRESETS, assetPrefix, sanitizeTheme, type PresetId } from "@/lib/theme";

const go = (lihat: string, kv: Record<string, string>): never =>
  redirect(`/admin/tampilan?${new URLSearchParams({ lihat, ...kv }).toString()}`);
const tabOf = (fd: FormData) => (str(fd, "lihat") === "po" ? "po" : "meja");

/**
 * Simpan draf, atau terbitkan (intent=publish). Semua isian lewat sanitizeTheme: nilai di luar daftar dibuang,
 * gambar hanya boleh dari folder toko ini, dan warna dihitung ulang supaya terbaca.
 */
export async function saveTheme(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const supabase = await createClient();
  const lihat = tabOf(fd);

  const upload = { error: null as string | null };
  async function pick(name: string): Promise<string | null> {
    const file = fd.get(name);
    if (file instanceof File && file.size > 0) {
      const up = await uploadImage(supabase, "branding", file, staff.tenantId);
      if (!up.ok) { upload.error ??= up.error; return null; }
      return up.url;
    }
    if (flag(fd, `${name}_del`)) return null;
    return str(fd, `${name}_keep`) || null;
  }

  const page = async (p: "d" | "p") => ({
    hero: { on: flag(fd, `${p}_hero_on`), title: str(fd, `${p}_hero_title`), subtitle: str(fd, `${p}_hero_sub`), height: str(fd, `${p}_hero_h`), image: await pick(`${p}_hero_img`) },
    announce: { on: flag(fd, `${p}_ann_on`), text: str(fd, `${p}_ann_text`) },
    info: { on: flag(fd, `${p}_info_on`), instagram: str(fd, `${p}_insta`), maps: str(fd, `${p}_maps`), hours: String(fd.get(`${p}_hours`) ?? "") },
  });

  // Ganti template = mulai dari gaya bawaan template itu (font, bentuk, tata letak, warna). Setelah itu boleh diubah lagi.
  const template = str(fd, "template") as PresetId;
  const changed = PRESETS[template] && template !== str(fd, "prev_template");
  const preset = PRESETS[template] ?? PRESETS.klasik;
  const look = changed
    ? { template, brand: null, accent: null, font: preset.font, radius: preset.radius, layout: preset.layout, card: preset.card }
    : {
        template, brand: flag(fd, "brand_auto") ? null : str(fd, "brand"), accent: flag(fd, "accent_auto") ? null : str(fd, "accent"),
        font: str(fd, "font"), radius: str(fd, "radius"), layout: str(fd, "layout"), card: str(fd, "card"),
      };

  const dinein = await page("d");
  const poBase = await page("p");
  const gallery: (string | null)[] = [];
  for (let i = 0; i < LIMITS.gallery; i += 1) gallery.push(await pick(`p_gal_${i}`));
  const raw = {
    v: 1, touched: true, look, dinein,
    po: {
      ...poBase,
      story: { on: flag(fd, "p_story_on"), title: str(fd, "p_story_title"), text: String(fd.get("p_story_text") ?? ""), image: await pick("p_story_img") },
      gallery: { on: flag(fd, "p_gal_on"), images: gallery },
      steps: { on: flag(fd, "p_steps_on"), items: Array.from({ length: LIMITS.steps }, (_, i) => str(fd, `p_step_${i}`)) },
      faq: { on: flag(fd, "p_faq_on"), items: Array.from({ length: LIMITS.faq }, (_, i) => ({ q: str(fd, `p_faq_q_${i}`), a: String(fd.get(`p_faq_a_${i}`) ?? "") })) },
    },
  };
  if (upload.error) go(lihat, { e: upload.error });

  const theme = sanitizeTheme(raw, { assetPrefix: assetPrefix(staff.tenantId), forceTouched: true });
  const publish = str(fd, "intent") === "publish";
 const now = new Date().toISOString();
const { error } = publish
  ? await supabase
      .from("store_themes")
      .upsert({ tenant_id: staff.tenantId, draft: theme, published: theme, updated_at: now }, { onConflict: "tenant_id" })
  : await supabase
      .from("store_themes")
      .upsert({ tenant_id: staff.tenantId, draft: theme, updated_at: now }, { onConflict: "tenant_id" });
  if (error) go(lihat, { e: "Gagal menyimpan tampilan." });
  go(lihat, { ok: publish ? "Tampilan diterbitkan. Pelanggan melihatnya dalam beberapa detik." : changed ? "Template diganti. Atur detailnya lalu terbitkan." : "Draf tersimpan. Lihat pratinjau di samping, lalu terbitkan kalau sudah pas." });
}

/** Buang perubahan draf: kembali ke tampilan yang sedang diterbitkan. */
export async function revertDraft(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const supabase = await createClient();
  const { data } = await supabase.from("store_themes").select("published").eq("tenant_id", staff.tenantId).maybeSingle();
  const { error } = await supabase.from("store_themes")
    .upsert({ tenant_id: staff.tenantId, draft: data?.published ?? {}, updated_at: new Date().toISOString() }, { onConflict: "tenant_id" });
  go(tabOf(fd), error ? { e: "Gagal mengembalikan draf." } : { ok: "Draf dikembalikan ke tampilan yang sedang diterbitkan." });
}

/** Kembalikan semuanya ke tampilan bawaan (draf dan terbitan). */
export async function resetTheme(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const supabase = await createClient();
  const { error } = await supabase.from("store_themes")
    .upsert({ tenant_id: staff.tenantId, draft: {}, published: {}, updated_at: new Date().toISOString() }, { onConflict: "tenant_id" });
  go(tabOf(fd), error ? { e: "Gagal mengembalikan tampilan." } : { ok: "Tampilan dikembalikan ke bawaan." });
}

// ---------- Identitas toko, pembayaran, dan pesan (langsung tersimpan, tanpa draf) ----------
const SETTINGS_BACK = "/admin/tampilan";

const percent = (fd: FormData, key: string) => {
  const n = Number(str(fd, key).replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : null;
};

/** Simpan identitas toko, pengaturan pembayaran, dan pesan untuk pelanggan. Berlaku langsung. */
export async function saveSettings(fd: FormData) {
  const staff = await requireStaff(["owner"]);
  const name = str(fd, "name");
  const color = str(fd, "primary_color");
  const tax = percent(fd, "tax_percent");
  const service = percent(fd, "service_percent");
  if (!name || name.length > 60) fail(SETTINGS_BACK, "Nama toko 1-60 karakter.");
  if (!/^#[0-9a-f]{6}$/i.test(color)) fail(SETTINGS_BACK, "Warna harus berformat #RRGGBB.");
  if (tax === null || service === null) fail(SETTINGS_BACK, "Pajak dan biaya layanan harus 0-100.");
  const slots = Number.parseInt(str(fd, "kitchen_slots"), 10);
  if (!(slots >= 1 && slots <= 20)) fail(SETTINGS_BACK, "Kapasitas dapur harus 1-20.");

  const supabase = await createClient();
  const row: Record<string, unknown> = {
    name, primary_color: color, tax_percent: tax, service_percent: service, kitchen_slots: slots,
    tagline: str(fd, "tagline").slice(0, 100) || null,
    address: str(fd, "address").slice(0, 200) || null,
    phone: str(fd, "phone").slice(0, 30) || null,
    accept_cash: flag(fd, "accept_cash"), accept_qris: flag(fd, "accept_qris"),
    accept_takeaway: flag(fd, "accept_takeaway"), is_open: flag(fd, "is_open"),
    closed_message: str(fd, "closed_message").slice(0, 200) || "Mohon maaf, toko sedang tutup.",
    po_closed_message: str(fd, "po_closed_message").slice(0, 200) || "Mohon maaf, masa PO telah habis. Jika ingin memesan dapat datang ke stand.",
    receipt_footer: str(fd, "receipt_footer").slice(0, 200) || "Terima kasih sudah memesan!",
  };

  for (const [field, column, removeKey] of [["logo", "logo_url", "remove_logo"], ["qris", "qris_image_url", "remove_qris"]] as const) {
    const file = fd.get(field);
    if (file instanceof File && file.size > 0) {
      const up = await uploadImage(supabase, "branding", file, staff.tenantId);
      if (!up.ok) fail(SETTINGS_BACK, up.error);
      row[column] = up.url;
    } else if (flag(fd, removeKey)) {
      row[column] = null;
    }
  }

  const { error } = await supabase.from("store_settings").update(row).eq("tenant_id", staff.tenantId);
  if (error) fail(SETTINGS_BACK, "Gagal menyimpan pengaturan.");
  done(SETTINGS_BACK, "Pengaturan toko tersimpan.");
}
