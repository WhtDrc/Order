import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmSubmit, Submit } from "@/components/admin/submit";
import { Check, Field, Notice, PageTitle, Panel, inputCls } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";
import { resolveProvider } from "@/lib/payments/provider";
import { getStoreSettings } from "@/lib/store";
import { createClient } from "@/lib/supabase/server";
import { requireTenant } from "@/lib/tenant";
import { getThemeForEditing } from "@/lib/theme-server";
import {
  CARDS, CARD_IDS, FONTS, FONT_IDS, HERO_HEIGHTS, LAYOUTS, LAYOUT_IDS, LIMITS, PRESETS, PRESET_IDS, RADII, RADIUS_IDS,
  type PageContent, type PoContent,
} from "@/lib/theme";
import { resetTheme, revertDraft, saveSettings, saveTheme } from "./actions";

export const metadata: Metadata = { title: "Tampilan" };
export const dynamic = "force-dynamic";

function ImageField({ name, label, current }: { name: string; label: string; current: string | null }) {
  return (
    <div className="grid gap-1.5 text-sm font-bold">
      {label}
      {current && (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current} alt="" className="size-16 rounded-xl object-cover" />
          <Check name={`${name}_del`} label="Hapus gambar ini" />
        </div>
      )}
      <input type="hidden" name={`${name}_keep`} value={current ?? ""} />
      <input name={name} type="file" accept="image/jpeg,image/png,image/webp" className={inputCls} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-2xl border border-line p-3 sm:p-4">
      <legend className="px-1 font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}

function PageFields({ p, c }: { p: "d" | "p"; c: PageContent }) {
  return (
    <div className="grid gap-4">
      <Group title="Banner di atas menu">
        <Check name={`${p}_hero_on`} label="Tampilkan banner" defaultChecked={c.hero.on} />
        <Field label="Judul" hint="Kosong = nama toko"><input name={`${p}_hero_title`} maxLength={60} defaultValue={c.hero.title} className={inputCls} /></Field>
        <Field label="Teks pendek" hint="Kosong = tagline toko"><input name={`${p}_hero_sub`} maxLength={120} defaultValue={c.hero.subtitle} className={inputCls} /></Field>
        <Field label="Tinggi banner">
          <select name={`${p}_hero_h`} defaultValue={c.hero.height} className={inputCls}>
            {Object.entries(HERO_HEIGHTS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
        <ImageField name={`${p}_hero_img`} label="Foto banner (opsional)" current={c.hero.image} />
      </Group>
      <Group title="Pengumuman atau promo">
        <Check name={`${p}_ann_on`} label="Tampilkan pita pengumuman" defaultChecked={c.announce.on} />
        <Field label="Teks pengumuman" hint="Contoh: Gratis es teh untuk pembelian di atas Rp50.000"><input name={`${p}_ann_text`} maxLength={120} defaultValue={c.announce.text} className={inputCls} /></Field>
      </Group>
      <Group title="Info toko di bawah menu">
        <Check name={`${p}_info_on`} label="Tampilkan info toko (alamat, telepon, jam buka)" defaultChecked={c.info.on} />
        <Field label="Jam buka" hint="Satu baris per hari, maksimal 7 baris"><textarea name={`${p}_hours`} rows={3} maxLength={240} defaultValue={c.info.hours} className={`${inputCls} py-2`} /></Field>
        <Field label="Instagram" hint="Nama akun saja, tanpa @"><input name={`${p}_insta`} maxLength={80} defaultValue={c.info.instagram} className={inputCls} /></Field>
        <Field label="Link Google Maps" hint="Alamat https dari Google Maps"><input name={`${p}_maps`} maxLength={300} defaultValue={c.info.maps} className={inputCls} /></Field>
      </Group>
    </div>
  );
}

function PoFields({ c }: { c: PoContent }) {
  return (
    <div className="grid gap-4">
      <Group title="Cara pre-order">
        <Check name="p_steps_on" label="Tampilkan langkah-langkah" defaultChecked={c.steps.on} />
        {Array.from({ length: LIMITS.steps }, (_, i) => (
          <Field key={i} label={`Langkah ${i + 1}`}><input name={`p_step_${i}`} maxLength={100} defaultValue={c.steps.items[i] ?? ""} className={inputCls} /></Field>
        ))}
      </Group>
      <Group title="Cerita toko">
        <Check name="p_story_on" label="Tampilkan cerita toko" defaultChecked={c.story.on} />
        <Field label="Judul"><input name="p_story_title" maxLength={60} defaultValue={c.story.title} className={inputCls} /></Field>
        <Field label="Cerita" hint="Maksimal 600 karakter"><textarea name="p_story_text" rows={4} maxLength={600} defaultValue={c.story.text} className={`${inputCls} py-2`} /></Field>
        <ImageField name="p_story_img" label="Foto (opsional)" current={c.story.image} />
      </Group>
      <Group title="Galeri foto">
        <Check name="p_gal_on" label="Tampilkan galeri" defaultChecked={c.gallery.on} />
        <p className="text-xs text-muted">Maksimal {LIMITS.gallery} foto. Total unggahan sekali simpan sebaiknya di bawah 4 MB: kompres foto dulu (disarankan di bawah 500 KB per foto).</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: LIMITS.gallery }, (_, i) => (
            <ImageField key={i} name={`p_gal_${i}`} label={`Foto ${i + 1}`} current={c.gallery.images[i] ?? null} />
          ))}
        </div>
      </Group>
      <Group title="Pertanyaan umum (FAQ)">
        <Check name="p_faq_on" label="Tampilkan FAQ" defaultChecked={c.faq.on} />
        {Array.from({ length: LIMITS.faq }, (_, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-2">
            <Field label={`Pertanyaan ${i + 1}`}><input name={`p_faq_q_${i}`} maxLength={100} defaultValue={c.faq.items[i]?.q ?? ""} className={inputCls} /></Field>
            <Field label="Jawaban"><textarea name={`p_faq_a_${i}`} rows={2} maxLength={300} defaultValue={c.faq.items[i]?.a ?? ""} className={`${inputCls} py-2`} /></Field>
          </div>
        ))}
      </Group>
    </div>
  );
}

const STEPS = [
  { title: "Pilih template", text: "Tiap template punya warna, font, dan tata letak awal. Pilih yang paling mendekati suasana tokomu." },
  { title: "Sesuaikan gaya", text: "Ubah warna tombol, warna aksen, font, bentuk sudut, tata letak, dan gaya kartu menu." },
  { title: "Isi halaman", text: "Atur banner, pita pengumuman, info toko, cerita, galeri foto, dan pertanyaan umum." },
  { title: "Simpan draf, lihat pratinjau", text: "Klik Simpan draf, lalu cek hasilnya di pratinjau samping. Pelanggan belum melihat perubahannya." },
  { title: "Terbitkan", text: "Kalau sudah pas, klik Terbitkan. Pelanggan melihat tampilan barunya dalam beberapa detik." },
];

function Guide() {
  return (
    <section className="mb-5 rounded-2xl border border-brand/30 bg-brand-soft p-4 sm:p-5">
      <h2 className="text-lg font-semibold text-brand">Cara mengubah tampilan</h2>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-brand-ink">{i + 1}</span>
            <span className="text-sm">
              <b className="block">{s.title}</b>
              <span className="text-muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 rounded-xl bg-surface/70 px-3 py-2 text-xs text-muted">
        Nama, slogan, logo, alamat, dan telepon toko ada di bagian <b>Pengaturan toko</b> di paling bawah halaman ini, dan berlaku
        langsung setelah disimpan. Simpan dulu perubahannya sebelum pindah bagian lain agar isian tidak hilang.
      </p>
    </section>
  );
}

export default async function ThemePage({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; lihat?: string }> }) {
  const staff = await requireStaff(["owner"]);
  const sp = await searchParams;
  const lihat = sp.lihat === "po" ? "po" : "meja";
  const supabase = await createClient();
  const [store, { draft, hasUnpublished }, { data: table }, tenant] = await Promise.all([
    getStoreSettings(),
    getThemeForEditing(staff.tenantId),
    supabase.from("dining_tables").select("token").eq("is_active", true).order("label").limit(1).maybeSingle(),
    requireTenant(),
  ]);
  const provider = resolveProvider(tenant.payment_provider);
  const modeText = provider === "midtrans" ? "QRIS otomatis (Midtrans): pembayaran terdeteksi sendiri, tidak perlu gambar QRIS."
    : provider === "mock" ? "Mode uji lokal: QR tiruan dengan tombol simulasi pembayaran."
    : "QRIS manual: pelanggan scan gambar QRIS toko, kasir menandai lunas setelah mengecek mutasi.";
  const file = "min-h-11 w-full rounded-xl border border-line bg-background p-2 text-sm";
  const look = draft.look;
  const preset = PRESETS[look.template];
  const previewSrc = lihat === "po" ? "/po?preview=1" : table ? `/t/${table.token}?preview=1` : null;
  const tab = (id: string) => `rounded-full px-4 py-2 text-sm font-bold ${lihat === id ? "bg-brand text-brand-ink" : "border border-line"}`;

  return (
    <>
      <PageTitle title="Tampilan" hint="Atur identitas toko dan tampilan halaman pesan pelanggan di satu tempat." />
      <Notice ok={sp.ok} e={sp.e} />
      <Guide />
      {hasUnpublished && <p className="mb-4 rounded-2xl bg-champagne/25 px-4 py-3 text-sm font-bold">Ada perubahan draf yang belum diterbitkan. Pelanggan masih melihat tampilan sebelumnya.</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <form action={saveTheme} className="grid gap-5">
          <input type="hidden" name="lihat" value={lihat} />
          <input type="hidden" name="prev_template" value={look.template} />

          <Panel title="1. Pilih template">
            <p className="mb-3 text-sm text-muted">Template menentukan warna, font, dan tata letak awal. Setelah memilih, kamu masih bisa mengubah detailnya di bawah.</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {PRESET_IDS.map((id) => {
                const p = PRESETS[id];
                return (
                  <label key={id} className="cursor-pointer">
                    <input type="radio" name="template" value={id} defaultChecked={look.template === id} className="peer sr-only" />
                    <span className="block overflow-hidden rounded-2xl border-2 border-line transition peer-checked:border-brand peer-checked:ring-2 peer-checked:ring-brand/30 peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                      <span className="block p-3" style={{ background: p.palette.background }}>
                        <span className="block rounded-lg p-2" style={{ background: p.palette.surface, border: `1px solid ${p.palette.line}` }}>
                          <span className="block h-2 w-2/3 rounded" style={{ background: p.palette.ink }} />
                          <span className="mt-1.5 block h-1.5 w-1/2 rounded" style={{ background: p.palette.muted }} />
                          <span className="mt-2 flex gap-1.5">
                            <span className="h-4 w-10 rounded" style={{ background: p.palette.brand }} />
                            <span className="h-4 w-4 rounded-full" style={{ background: p.palette.accent }} />
                          </span>
                        </span>
                      </span>
                      <span className="block bg-surface p-3">
                        <span className="block font-bold">{p.name}</span>
                        <span className="block text-xs text-muted">{p.blurb}</span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </Panel>

          <Panel title="2. Gaya">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Field label="Warna utama (tombol)"><input type="color" name="brand" defaultValue={look.brand ?? preset.palette.brand} className="h-11 w-full rounded-xl border border-line" /></Field>
                <Check name="brand_auto" label="Pakai warna dari template" defaultChecked={look.brand === null} />
              </div>
              <div>
                <Field label="Warna aksen (harga, hiasan)"><input type="color" name="accent" defaultValue={look.accent ?? preset.palette.accent} className="h-11 w-full rounded-xl border border-line" /></Field>
                <Check name="accent_auto" label="Pakai warna dari template" defaultChecked={look.accent === null} />
              </div>
              <Field label="Font">
                <select name="font" defaultValue={look.font} className={inputCls}>{FONT_IDS.map((id) => <option key={id} value={id}>{FONTS[id].label}</option>)}</select>
              </Field>
              <Field label="Bentuk sudut">
                <select name="radius" defaultValue={look.radius} className={inputCls}>{RADIUS_IDS.map((id) => <option key={id} value={id}>{RADII[id].label}</option>)}</select>
              </Field>
              <Field label="Tata letak menu">
                <select name="layout" defaultValue={look.layout} className={inputCls}>{LAYOUT_IDS.map((id) => <option key={id} value={id}>{LAYOUTS[id]}</option>)}</select>
              </Field>
              <Field label="Gaya kartu">
                <select name="card" defaultValue={look.card} className={inputCls}>{CARD_IDS.map((id) => <option key={id} value={id}>{CARDS[id]}</option>)}</select>
              </Field>
            </div>
            <p className="mt-3 text-xs text-muted">Warna teks dihitung otomatis supaya selalu terbaca, apa pun warna yang kamu pilih.</p>
          </Panel>

          <Panel title="3. Halaman makan di tempat (QR meja)">
            <PageFields p="d" c={draft.dinein} />
          </Panel>

          <Panel title="4. Halaman pre-order">
            <div className="grid gap-4">
              <PageFields p="p" c={draft.po} />
              <PoFields c={draft.po} />
            </div>
          </Panel>

          <div className="sticky bottom-3 z-10 flex flex-wrap gap-3 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur">
            <Submit name="intent" value="draft" variant="outline">Simpan draf</Submit>
            <Submit name="intent" value="publish">Terbitkan</Submit>
          </div>
        </form>

        <aside className="grid gap-3 lg:sticky lg:top-4">
          <div className="flex items-center gap-2">
            <Link href="/admin/tampilan?lihat=meja" className={tab("meja")}>Makan di tempat</Link>
            <Link href="/admin/tampilan?lihat=po" className={tab("po")}>Pre-order</Link>
          </div>
          <div className="mx-auto w-[22rem] max-w-full overflow-hidden rounded-[2rem] border-4 border-ink/80 bg-white shadow-xl">
            {previewSrc ? (
              <iframe title="Pratinjau tampilan" src={previewSrc} className="h-[38rem] w-full" />
            ) : (
              <p className="p-6 text-sm text-muted">Buat minimal satu meja aktif di Meja dan QR untuk melihat pratinjau halaman makan di tempat.</p>
            )}
          </div>
          <p className="text-center text-xs text-muted">Pratinjau menampilkan <b>draf</b>. Klik Simpan draf untuk memperbaruinya. Hanya kamu yang melihatnya.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <form action={revertDraft}><input type="hidden" name="lihat" value={lihat} /><ConfirmSubmit message="Buang perubahan draf dan kembali ke tampilan yang sedang diterbitkan?">Buang perubahan draf</ConfirmSubmit></form>
            <form action={resetTheme}><input type="hidden" name="lihat" value={lihat} /><ConfirmSubmit message="Kembalikan semuanya ke tampilan bawaan? Tampilan yang diterbitkan juga ikut kembali.">Kembalikan ke bawaan</ConfirmSubmit></form>
          </div>
        </aside>
      </div>

      <div className="mt-10">
        <h2 className="mb-1 text-2xl font-semibold">Pengaturan toko</h2>
        <p className="mb-4 text-muted">Identitas toko, pembayaran, dan pesan untuk pelanggan. Perubahan di sini langsung tersimpan.</p>
        <form action={saveSettings} className="grid gap-5">
          <Panel title="Identitas toko">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nama toko"><input name="name" required maxLength={60} defaultValue={store.name} className={inputCls} /></Field>
              <Field label="Slogan"><input name="tagline" maxLength={100} defaultValue={store.tagline ?? ""} className={inputCls} /></Field>
              <Field label="Nomor telepon toko"><input name="phone" maxLength={30} defaultValue={store.phone ?? ""} className={inputCls} /></Field>
              <Field label="Alamat"><input name="address" maxLength={200} defaultValue={store.address ?? ""} className={inputCls} /></Field>
              <Check name="is_open" label="Toko buka (pelanggan bisa memesan)" defaultChecked={store.is_open} />
              <Field label="Warna utama aplikasi" hint="Dipakai di header dan tombol aplikasi staf, mis. #17382d"><input name="primary_color" type="color" defaultValue={store.primary_color} className={`${inputCls} p-1`} /></Field>
              <Field label="Logo" hint="JPG, PNG, atau WebP, maksimal 2 MB"><input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className={file} /></Field>
              {store.logo_url && (
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={store.logo_url} alt="Logo saat ini" className="size-16 rounded-xl border border-line bg-white object-contain p-1" />
                  <Check name="remove_logo" label="Hapus logo saat ini" />
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Pembayaran">
            <div className="grid gap-3 sm:grid-cols-2">
              <Check name="accept_cash" label="Terima tunai" defaultChecked={store.accept_cash} />
              <Check name="accept_qris" label="Terima QRIS" defaultChecked={store.accept_qris} />
              <Check name="accept_takeaway" label="Izinkan bawa pulang" defaultChecked={store.accept_takeaway} />
              <div />
              <div className="sm:col-span-2">
                <Field label="Gambar QRIS toko" hint="Unggah QRIS dari bank atau e-wallet toko. Opsi QRIS baru muncul kalau gambar ini ada.">
                  <input name="qris" type="file" accept="image/jpeg,image/png,image/webp" className={file} />
                </Field>
                {store.qris_image_url && (
                  <div className="mt-2 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={store.qris_image_url} alt="QRIS saat ini" className="size-24 rounded-xl border border-line bg-white object-contain p-1" />
                    <Check name="remove_qris" label="Hapus QRIS saat ini" />
                  </div>
                )}
              </div>
              <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm font-bold text-brand sm:col-span-2">Mode pembayaran QRIS saat ini: {modeText} (diatur oleh admin platform).</p>
              <Field label="Pajak (%)"><input name="tax_percent" inputMode="decimal" defaultValue={store.tax_percent} className={inputCls} /></Field>
              <Field label="Biaya layanan (%)" hint="Pajak dihitung dari subtotal ditambah biaya layanan"><input name="service_percent" inputMode="decimal" defaultValue={store.service_percent} className={inputCls} /></Field>
              <Field label="Kapasitas dapur" hint="Berapa pesanan yang bisa dikerjakan bersamaan. Dipakai untuk perkiraan waktu siap."><input name="kitchen_slots" type="number" inputMode="numeric" min={1} max={20} defaultValue={store.kitchen_slots} className={inputCls} /></Field>
            </div>
          </Panel>

          <Panel title="Pesan untuk pelanggan">
            <div className="grid gap-3">
              <Field label="Saat toko tutup"><input name="closed_message" maxLength={200} defaultValue={store.closed_message} className={inputCls} /></Field>
              <Field label="Saat masa PO habis"><input name="po_closed_message" maxLength={200} defaultValue={store.po_closed_message} className={inputCls} /></Field>
              <Field label="Penutup struk"><input name="receipt_footer" maxLength={200} defaultValue={store.receipt_footer} className={inputCls} /></Field>
            </div>
          </Panel>

          <div><Submit size="lg">Simpan pengaturan toko</Submit></div>
        </form>
      </div>
    </>
  );
}
