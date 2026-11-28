// Tema tampilan toko. Murni data + fungsi (tanpa akses database), aman dipakai di server maupun komponen.
// Toko TIDAK menulis kode: mereka hanya memilih nilai dari daftar di bawah, dan semua isian dibersihkan oleh sanitizeTheme.
// Warna dihitung ulang supaya selalu terbaca (kontras), dan gambar hanya boleh dari folder toko itu sendiri.

export type PresetId = "klasik" | "kafe" | "gelap" | "segar" | "tegas" | "manis";
export type FontId = "klasik" | "modern" | "ramah" | "elegan" | "buku";
export type RadiusId = "none" | "soft" | "round" | "pill";
export type LayoutId = "kartu" | "daftar" | "besar";
export type CardId = "outline" | "flat" | "shadow";
export type HeroHeight = "s" | "m" | "l";

export interface Palette {
  dark: boolean; background: string; surface: string; surface2: string; ink: string; inkSoft: string; muted: string; line: string;
  brand: string; accent: string;
}
export interface Preset { id: PresetId; name: string; blurb: string; palette: Palette; font: FontId; radius: RadiusId; layout: LayoutId; card: CardId }

export const PRESETS: Record<PresetId, Preset> = {
  klasik: {
    id: "klasik", name: "Klasik Hijau", blurb: "Bersih dan tenang. Cocok untuk hampir semua toko.",
    palette: { dark: false, background: "#ffffff", surface: "#ffffff", surface2: "#f7f7f5", ink: "#161616", inkSoft: "#555555", muted: "#8a8a8a", line: "#eeeeee", brand: "#17382d", accent: "#c9a66b" },
    font: "klasik", radius: "pill", layout: "kartu", card: "outline",
  },
  kafe: {
    id: "kafe", name: "Kafe Hangat", blurb: "Krem dan cokelat, terasa hangat seperti kedai kopi.",
    palette: { dark: false, background: "#fbf6ef", surface: "#fffdf9", surface2: "#f3e9db", ink: "#2b1d14", inkSoft: "#5b4636", muted: "#8f7a68", line: "#e8dccb", brand: "#7a4a2b", accent: "#d9a05b" },
    font: "klasik", radius: "round", layout: "besar", card: "shadow",
  },
  gelap: {
    id: "gelap", name: "Gelap Elegan", blurb: "Mode gelap dengan aksen emas. Kesan premium untuk malam hari.",
    palette: { dark: true, background: "#0f1412", surface: "#17201c", surface2: "#1e2924", ink: "#f3efe6", inkSoft: "#cfc9bb", muted: "#9aa39c", line: "#2a3631", brand: "#d4af6a", accent: "#d4af6a" },
    font: "elegan", radius: "round", layout: "kartu", card: "outline",
  },
  segar: {
    id: "segar", name: "Segar Pastel", blurb: "Hijau mint dan persik yang ceria. Cocok untuk jus, salad, dan dessert.",
    palette: { dark: false, background: "#f4fbf8", surface: "#ffffff", surface2: "#e6f5ee", ink: "#12332a", inkSoft: "#3f5f55", muted: "#6f8f84", line: "#d8eee5", brand: "#1f9d77", accent: "#ff9f80" },
    font: "ramah", radius: "pill", layout: "daftar", card: "shadow",
  },
  tegas: {
    id: "tegas", name: "Tegas Modern", blurb: "Hitam putih dengan aksen kuning. Berani dan rapi.",
    palette: { dark: false, background: "#ffffff", surface: "#ffffff", surface2: "#f2f2f2", ink: "#0b0b0b", inkSoft: "#444444", muted: "#767676", line: "#d4d4d4", brand: "#111111", accent: "#f5c400" },
    font: "modern", radius: "none", layout: "besar", card: "outline",
  },
  manis: {
    id: "manis", name: "Roti dan Kue", blurb: "Merah muda dan cokelat lembut. Cocok untuk bakery dan kue.",
    palette: { dark: false, background: "#fff7f5", surface: "#ffffff", surface2: "#ffe9e4", ink: "#3b2323", inkSoft: "#6b4a48", muted: "#9b7f7c", line: "#f6d9d3", brand: "#c2485f", accent: "#f0a58f" },
    font: "elegan", radius: "soft", layout: "kartu", card: "shadow",
  },
};
export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

/** Pasangan font (semua dimuat dari next/font di layout). body/display = nama variabel CSS. */
export const FONTS: Record<FontId, { label: string; body: string; display: string }> = {
  klasik: { label: "Klasik (Manrope dan Fraunces)", body: "--font-manrope", display: "--font-fraunces" },
  modern: { label: "Modern (DM Sans dan Space Grotesk)", body: "--font-dmsans", display: "--font-spacegrotesk" },
  ramah: { label: "Ramah (Nunito dan Poppins)", body: "--font-nunito", display: "--font-poppins" },
  elegan: { label: "Elegan (Manrope dan Playfair)", body: "--font-manrope", display: "--font-playfair" },
  buku: { label: "Buku (Lora)", body: "--font-lora", display: "--font-lora" },
};
export const FONT_IDS = Object.keys(FONTS) as FontId[];

export const RADII: Record<RadiusId, { label: string; card: string; btn: string }> = {
  none: { label: "Tegas (hampir siku)", card: "0.25rem", btn: "0.25rem" },
  soft: { label: "Lembut", card: "1rem", btn: "0.75rem" },
  round: { label: "Membulat", card: "1.25rem", btn: "1rem" },
  pill: { label: "Bulat penuh", card: "1.5rem", btn: "999px" },
};
export const RADIUS_IDS = Object.keys(RADII) as RadiusId[];

export const LAYOUTS: Record<LayoutId, string> = { kartu: "Kartu foto (2 kolom)", daftar: "Daftar ringkas", besar: "Kartu besar (1 kolom)" };
export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];
export const CARDS: Record<CardId, string> = { outline: "Garis tepi", flat: "Polos", shadow: "Bayangan lembut" };
export const CARD_IDS = Object.keys(CARDS) as CardId[];
export const HERO_HEIGHTS: Record<HeroHeight, string> = { s: "Pendek", m: "Sedang", l: "Tinggi" };

// ---------- Isi ----------
export interface Hero { on: boolean; title: string; subtitle: string; image: string | null; height: HeroHeight }
export interface Announce { on: boolean; text: string }
export interface Info { on: boolean; instagram: string; maps: string; hours: string }
export interface PageContent { hero: Hero; announce: Announce; info: Info }
export interface PoContent extends PageContent {
  story: { on: boolean; title: string; text: string; image: string | null };
  gallery: { on: boolean; images: string[] };
  steps: { on: boolean; items: string[] };
  faq: { on: boolean; items: { q: string; a: string }[] };
}
export interface Look { template: PresetId; brand: string | null; accent: string | null; font: FontId; radius: RadiusId; layout: LayoutId; card: CardId }
export interface Theme { v: 1; touched: boolean; look: Look; dinein: PageContent; po: PoContent }

export const LIMITS = { gallery: 6, steps: 4, faq: 5 } as const;

const pageDefaults = (on: boolean): PageContent => ({
  hero: { on, title: "", subtitle: "", image: null, height: "m" },
  announce: { on: false, text: "" },
  info: { on, instagram: "", maps: "", hours: "" },
});

/** Bawaan untuk form Tampilan (hero dan info menyala supaya halaman tidak sepi). */
export function defaultTheme(): Theme {
  const p = PRESETS.klasik;
  return {
    v: 1, touched: true,
    look: { template: "klasik", brand: null, accent: null, font: p.font, radius: p.radius, layout: p.layout, card: p.card },
    dinein: pageDefaults(true),
    po: {
      ...pageDefaults(true),
      story: { on: false, title: "", text: "", image: null },
      gallery: { on: false, images: [] },
      steps: { on: true, items: ["Pilih menu dan isi data pemesan", "Bayar sesuai petunjuk di layar", "Ambil pesanan di tanggal yang ditentukan"] },
      faq: { on: false, items: [] },
    },
  };
}

/** Toko yang belum pernah mengatur tampilan: persis seperti sebelumnya (tanpa banner/blok). */
function legacyTheme(): Theme {
  const d = defaultTheme();
  return {
    ...d, touched: false,
    dinein: pageDefaults(false),
    po: { ...pageDefaults(false), story: { ...d.po.story, on: false }, gallery: { on: false, images: [] }, steps: { on: false, items: [] }, faq: { on: false, items: [] } },
  };
}

// ---------- Pembersih (semua masukan dari toko lewat sini) ----------
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback);
const CTRL = /[\u0000-\u001f\u007f]/g;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(CTRL, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const multiline = (v: unknown, max: number, lines: number) =>
  typeof v === "string"
    ? v.replace(/\r/g, "").split("\n").map((l) => l.replace(CTRL, " ").trim()).filter(Boolean).slice(0, lines).join("\n").slice(0, max)
    : "";
const flagOf = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const hex = (v: unknown): string | null => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null);

export interface SanitizeContext {
  /** Awalan URL gambar yang diizinkan, mis. https://xxx.supabase.co/storage/v1/object/public/branding/<tenant_id>/ */
  assetPrefix: string;
  /** True saat pratinjau draf: tampilkan seperti sudah diatur walau draf masih kosong. */
  forceTouched?: boolean;
}

// Gambar hanya boleh dari folder toko sendiri (tidak ada gambar dari situs lain, tidak ada pelacak).
const image = (v: unknown, prefix: string): string | null =>
  typeof v === "string" && v.length <= 500 && v.startsWith(prefix) && /^[A-Za-z0-9:/._~%-]+$/.test(v) ? v : null;

function instagram(v: unknown): string {
  const h = text(v, 80).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(h) ? h : "";
}

function maps(v: unknown): string {
  if (typeof v !== "string") return "";
  try {
    const u = new URL(v.trim());
    if (u.protocol !== "https:" || v.length > 300) return "";
    const host = u.hostname.toLowerCase();
    const google = host === "google.com" || host.endsWith(".google.com");
    const short = host === "goo.gl" || host.endsWith(".goo.gl") || host === "g.page";
    if ((google && u.pathname.startsWith("/maps")) || short) return u.toString();
  } catch { /* tidak valid */ }
  return "";
}

function page(raw: unknown, base: PageContent, ctx: SanitizeContext): PageContent {
  const r = obj(raw), h = obj(r.hero), a = obj(r.announce), i = obj(r.info);
  return {
    hero: {
      on: flagOf(h.on, base.hero.on), title: text(h.title, 60), subtitle: text(h.subtitle, 120),
      image: image(h.image, ctx.assetPrefix), height: oneOf(h.height, ["s", "m", "l"] as const, "m"),
    },
    announce: { on: flagOf(a.on, base.announce.on), text: text(a.text, 120) },
    info: { on: flagOf(i.on, base.info.on), instagram: instagram(i.instagram), maps: maps(i.maps), hours: multiline(i.hours, 240, 7) },
  };
}

/** Bersihkan isi tema dari mana pun (database atau form). Nilai tidak valid diganti bawaan. Tidak pernah melempar error. */
export function sanitizeTheme(input: unknown, ctx: SanitizeContext): Theme {
  const r = obj(input);
  const touched = r.touched === true || ctx.forceTouched === true;
  const base = touched ? defaultTheme() : legacyTheme();
  const look = obj(r.look);
  const template = oneOf(look.template, PRESET_IDS, "klasik");
  const preset = PRESETS[template];
  const po = obj(r.po), story = obj(po.story), gallery = obj(po.gallery), steps = obj(po.steps), faq = obj(po.faq);

  return {
    v: 1, touched,
    look: {
      template, brand: hex(look.brand), accent: hex(look.accent),
      font: oneOf(look.font, FONT_IDS, preset.font), radius: oneOf(look.radius, RADIUS_IDS, preset.radius),
      layout: oneOf(look.layout, LAYOUT_IDS, preset.layout), card: oneOf(look.card, CARD_IDS, preset.card),
    },
    dinein: page(r.dinein, base.dinein, ctx),
    po: {
      ...page(r.po, base.po, ctx),
      story: { on: flagOf(story.on, false), title: text(story.title, 60), text: multiline(story.text, 600, 8), image: image(story.image, ctx.assetPrefix) },
      gallery: {
        on: flagOf(gallery.on, false),
        images: (Array.isArray(gallery.images) ? gallery.images : []).map((u) => image(u, ctx.assetPrefix)).filter((u): u is string => !!u).slice(0, LIMITS.gallery),
      },
      steps: {
        on: flagOf(steps.on, base.po.steps.on),
        items: (Array.isArray(steps.items) ? steps.items : base.po.steps.items).map((s) => text(s, 100)).filter(Boolean).slice(0, LIMITS.steps),
      },
      faq: {
        on: flagOf(faq.on, false),
        items: (Array.isArray(faq.items) ? faq.items : [])
          .map((x) => ({ q: text(obj(x).q, 100), a: multiline(obj(x).a, 300, 4) }))
          .filter((x) => x.q && x.a).slice(0, LIMITS.faq),
      },
    },
  };
}

// ---------- Warna: selalu terbaca ----------
function rgb(h: string): [number, number, number] {
  const n = Number.parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex(c: [number, number, number]): string {
  return `#${c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("")}`;
}
export function luminance(h: string): number {
  const [r, g, b] = rgb(h).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/** Teks di atas warna latar: putih atau hampir hitam, mana yang lebih terbaca. */
export const readableOn = (bg: string): string => (contrast(bg, "#ffffff") >= contrast(bg, "#111111") ? "#ffffff" : "#111111");
function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}
/** Geser warna menuju hitam/putih sampai kontrasnya cukup terhadap latar. */
export function ensureContrast(fg: string, bg: string, min: number): string {
  if (contrast(fg, bg) >= min) return fg;
  const target = luminance(bg) > 0.5 ? "#000000" : "#ffffff";
  for (let i = 1; i <= 10; i += 1) {
    const c = mix(fg, target, i / 10);
    if (contrast(c, bg) >= min) return c;
  }
  return target;
}

/**
 * CSS variabel untuk halaman pelanggan. Hanya berisi nilai dari daftar di atas atau warna hex yang sudah divalidasi,
 * jadi tidak ada cara menyisipkan kode. Kosong untuk toko yang belum mengatur tampilan (tampilan lama tidak berubah).
 */
export function buildCss(theme: Theme): string {
  if (!theme.touched) return "";
  const pal = PRESETS[theme.look.template].palette;
  const brand = ensureContrast(theme.look.brand ?? pal.brand, pal.background, 1.6);
  const accent = theme.look.accent ?? pal.accent;
  const r = RADII[theme.look.radius];
  const f = FONTS[theme.look.font];
  const vars = [
    `--background:${pal.background}`, `--surface:${pal.surface}`, `--surface-2:${pal.surface2}`,
    `--ink:${pal.ink}`, `--ink-soft:${pal.inkSoft}`, `--muted:${pal.muted}`, `--line:${pal.line}`,
    `--brand:${brand}`, `--brand-ink:${readableOn(brand)}`,
    `--brand-soft:color-mix(in srgb, ${brand} 12%, transparent)`, `--ring:color-mix(in srgb, ${brand} 35%, transparent)`,
    `--champagne:${accent}`, `--gold:${ensureContrast(accent, pal.surface, 3)}`,
    `--r-card:${r.card}`, `--r-btn:${r.btn}`,
    `--card-border:${theme.look.card === "outline" ? "1px solid var(--line)" : "1px solid transparent"}`,
    `--card-shadow:${theme.look.card === "shadow" ? "0 10px 28px -14px rgba(0,0,0,.35)" : "none"}`,
  ];
  // Font: hanya ditimpa kalau berbeda dari bawaan (menghindari rujukan melingkar).
  if (f.body !== "--font-manrope") vars.push(`--font-manrope:var(${f.body})`);
  if (f.display !== "--font-fraunces") vars.push(`--font-fraunces:var(${f.display})`);
  return `html:root{${vars.join(";")};color-scheme:${pal.dark ? "dark" : "light"}}`;
}

/** Awalan URL gambar milik satu toko (folder tenant_id di bucket branding). */
export const assetPrefix = (tenantId: string): string =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""}/storage/v1/object/public/branding/${tenantId}/`;
