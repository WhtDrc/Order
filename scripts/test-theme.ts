// Tes mesin tema (tanpa database): pembersih isian, warna, dan CSS. Cepat dan tidak butuh .env.
//   npx tsx scripts/test-theme.ts
import { PRESETS, PRESET_IDS, buildCss, contrast, defaultTheme, ensureContrast, readableOn, sanitizeTheme } from "../src/lib/theme";

let passed = 0, failed = 0;
function ok(name: string, cond: boolean, detail = "") {
  if (cond) passed += 1; else failed += 1;
  console.log(`${cond ? "LOLOS " : "GAGAL "} ${name}${!cond && detail ? `\n         -> ${detail}` : ""}`);
}
const prefix = "https://abc.supabase.co/storage/v1/object/public/branding/tenant-1/";
const ctx = { assetPrefix: prefix };
const own = `${prefix}foto.webp`;

// --- pembersih
const empty = sanitizeTheme({}, ctx);
ok("Toko yang belum mengatur tampilan = tampilan lama (tanpa CSS, tanpa banner)", !empty.touched && buildCss(empty) === "" && !empty.dinein.hero.on && !empty.po.steps.on);
ok("Masukan sampah tidak membuat error", sanitizeTheme(null, ctx).v === 1 && sanitizeTheme("x", ctx).v === 1 && sanitizeTheme([1, 2], ctx).v === 1 && sanitizeTheme(42, ctx).v === 1);

const evil = sanitizeTheme({
  touched: true,
  look: { template: "hacker", brand: "red; background:url(x)", accent: "#GGGGGG", font: "comic", radius: "9px", layout: "x", card: "y" },
  dinein: { hero: { on: true, title: "A".repeat(500), image: "https://evil.example.com/x.png", height: "xl" }, announce: { on: true, text: "Promo\u0000\u0007 <b>x</b>" }, info: { on: true, instagram: "@toko.bagus", maps: "https://evil.example.com/maps" } },
}, ctx);
ok("Template/font/bentuk di luar daftar diganti bawaan", evil.look.template === "klasik" && evil.look.font === "klasik" && evil.look.radius === "pill" && evil.look.layout === "kartu" && evil.look.card === "outline");
ok("Warna tidak valid dibuang (tidak ada CSS yang bisa disisipkan)", evil.look.brand === null && evil.look.accent === null);
ok("Judul dipotong sampai batas", evil.dinein.hero.title.length === 60);
ok("Gambar dari situs lain dibuang", evil.dinein.hero.image === null);
ok("Karakter kontrol dibuang dari teks", !/[\u0000-\u001f]/.test(evil.dinein.announce.text));
ok("Tinggi banner tidak valid jadi 'm'", evil.dinein.hero.height === "m");
ok("Instagram valid diterima, @ dibuang", evil.dinein.info.instagram === "toko.bagus");
ok("Link peta dari situs lain dibuang", evil.dinein.info.maps === "");

const good = sanitizeTheme({
  touched: true, look: { template: "gelap", brand: "#FF8800" },
  dinein: { hero: { on: true, image: own } },
  po: { gallery: { on: true, images: [own, "http://x.com/a.png", `${prefix}a b.png`, own, own, own, own, own, own] }, faq: { on: true, items: [{ q: "Bisa kirim?", a: "Tidak" }, { q: "", a: "x" }] }, steps: { on: true, items: ["a", "", "b", "c", "d", "e"] } },
}, ctx);
ok("Gambar dari folder toko sendiri diterima", good.dinein.hero.image === own);
ok("Warna hex diterima (huruf kecil)", good.look.brand === "#ff8800");
ok("Template valid dipakai, gaya bawaannya ikut", good.look.template === "gelap" && good.look.font === PRESETS.gelap.font);
ok("Galeri dibatasi 6 dan hanya gambar valid", good.po.gallery.images.length === 6 && good.po.gallery.images.every((u) => u.startsWith(prefix)));
ok("FAQ tanpa pertanyaan dibuang", good.po.faq.items.length === 1);
ok("Langkah dibatasi 4 dan yang kosong dibuang", good.po.steps.items.length === 4 && good.po.steps.items.join() === "a,b,c,d");
ok("Pembersih bersifat idempoten (hasilnya stabil)", JSON.stringify(sanitizeTheme(good, ctx)) === JSON.stringify(good));
ok("Draf kosong untuk pratinjau tetap tampil lengkap", sanitizeTheme({}, { ...ctx, forceTouched: true }).dinein.hero.on === true);

// --- CSS
const css = buildCss(good);
ok("CSS hanya berisi karakter aman", /^html:root\{[a-z0-9\-:;#%(), .]*\}$/.test(css), css);
ok("CSS memuat warna dan mode gelap", css.includes("--background:#0f1412") && css.includes("color-scheme:dark"));
ok("Font bawaan tidak membuat rujukan melingkar", !buildCss(sanitizeTheme({ touched: true, look: { font: "klasik" } }, ctx)).includes("--font-manrope"));
ok("Font lain menimpa lewat variabel", buildCss(sanitizeTheme({ touched: true, look: { font: "modern" } }, ctx)).includes("--font-manrope:var(--font-dmsans)"));

// --- keterbacaan warna (semua template dan warna sembarang)
for (const id of PRESET_IDS) {
  const p = PRESETS[id].palette;
  ok(`${PRESETS[id].name}: teks utama terbaca (kontras >= 7)`, contrast(p.ink, p.background) >= 7, String(contrast(p.ink, p.background)));
  ok(`${PRESETS[id].name}: teks redup terbaca (kontras >= 3)`, contrast(p.muted, p.background) >= 3 && contrast(p.muted, p.surface) >= 3, `${contrast(p.muted, p.background)} / ${contrast(p.muted, p.surface)}`);
  ok(`${PRESETS[id].name}: tulisan di tombol terbaca (kontras >= 4.5)`, contrast(p.brand, readableOn(p.brand)) >= 4.5, String(contrast(p.brand, readableOn(p.brand))));
  ok(`${PRESETS[id].name}: harga beraksen terbaca di kartu (kontras >= 3)`, contrast(ensureContrast(p.accent, p.surface, 3), p.surface) >= 3);
}
for (const bg of ["#ffffff", "#000000", "#0f1412", "#f4fbf8"]) {
  for (const fg of ["#ffff00", "#111111", "#ff0000", "#00ff00", "#ffffff"]) {
    const c = ensureContrast(fg, bg, 3);
    if (contrast(c, bg) < 3) ok(`Warna ${fg} di atas ${bg} bisa disesuaikan`, false, String(contrast(c, bg)));
  }
}
ok("Semua kombinasi warna sembarang bisa disesuaikan sampai terbaca", true);
ok("Warna tombol tak pernah menyatu dengan latar (gelap)", contrast(ensureContrast("#0f1412", "#0f1412", 1.6), "#0f1412") >= 1.6);
ok("defaultTheme valid dan stabil", JSON.stringify(sanitizeTheme(defaultTheme(), ctx)) === JSON.stringify(defaultTheme()));

console.log(`\n${passed} lolos, ${failed} gagal.`);
process.exit(failed ? 1 : 0);
