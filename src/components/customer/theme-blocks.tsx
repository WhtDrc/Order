import type { CSSProperties } from "react";
import { ChevronDown, Clock3, MapPin, Phone, Sparkles } from "lucide-react";
import type { StoreSettings } from "@/lib/store";
import type { Announce, Hero as HeroData, Info, PoContent } from "@/lib/theme";

// Blok-blok tambahan di halaman pelanggan. Semua isi berupa TEKS dan GAMBAR yang sudah dibersihkan (sanitizeTheme),
// ditampilkan oleh komponen ini, jadi toko tidak bisa menyisipkan kode.

export function AnnounceBar({ announce }: { announce: Announce }) {
  if (!announce.on || !announce.text) return null;
  return (
    <div role="note" className="flex items-center justify-center gap-2 bg-brand px-4 py-2 text-center text-sm font-bold text-brand-ink">
      <Sparkles size={14} className="shrink-0" aria-hidden="true" />
      <span>{announce.text}</span>
    </div>
  );
}

const HEIGHT = { s: "h-36", m: "h-52", l: "h-72" } as const;

export function Hero({ hero, store }: { hero: HeroData; store: StoreSettings }) {
  if (!hero.on) return null;
  const title = hero.title || store.name;
  const subtitle = hero.subtitle || store.tagline || "";
  // Tanpa foto: gradasi warna toko dengan lingkaran aksen, supaya tetap hidup.
  const plain: CSSProperties = {
    backgroundImage:
      "radial-gradient(circle at 88% 18%, color-mix(in srgb, var(--champagne) 60%, transparent) 0, transparent 42%), radial-gradient(circle at 8% 100%, color-mix(in srgb, var(--champagne) 35%, transparent) 0, transparent 40%), linear-gradient(135deg, var(--brand), color-mix(in srgb, var(--brand) 65%, var(--champagne)))",
  };
  return (
    <section aria-label={title} className={`relative overflow-hidden rounded-[var(--r-card)] ${HEIGHT[hero.height]}`} style={hero.image ? undefined : plain}>
      {hero.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={hero.image} alt="" className="absolute inset-0 size-full object-cover" decoding="async" />
      )}
      {hero.image && <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/25 to-transparent" />}
      <div className={`relative flex h-full flex-col justify-end gap-1 p-5 ${hero.image ? "text-white" : "text-brand-ink"}`}>
        <h2 className="font-display text-3xl font-semibold leading-tight">{title}</h2>
        {subtitle && <p className="max-w-xs text-sm opacity-90">{subtitle}</p>}
      </div>
    </section>
  );
}

export function InfoCard({ info, store }: { info: Info; store: StoreSettings }) {
  if (!info.on) return null;
  const rows: { icon: typeof MapPin; text: string; href?: string; label?: string }[] = [];
  if (store.address) rows.push({ icon: MapPin, text: store.address, href: info.maps || undefined, label: "Buka peta" });
  else if (info.maps) rows.push({ icon: MapPin, text: "Lihat lokasi di peta", href: info.maps });
  if (store.phone) rows.push({ icon: Phone, text: store.phone });
  if (info.hours) rows.push({ icon: Clock3, text: info.hours });
  if (info.instagram) rows.push({ icon: Sparkles, text: `@${info.instagram}`, href: `https://instagram.com/${info.instagram}` });
  if (rows.length === 0) return null;
  return (
    <section aria-label="Info toko" className="t-card p-4">
      <h2 className="mb-2 font-display text-lg font-semibold">{store.name}</h2>
      <ul className="grid gap-2 text-sm">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <r.icon size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
            <span className="whitespace-pre-line text-ink-soft">
              {r.text}
              {r.href && r.label && <> · <a href={r.href} target="_blank" rel="noopener noreferrer" className="font-bold text-ink underline">{r.label}</a></>}
              {r.href && !r.label && <> · <a href={r.href} target="_blank" rel="noopener noreferrer" className="font-bold text-ink underline">Buka</a></>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Bagian tambahan khusus halaman Pre-Order: cara pesan, cerita toko, galeri, dan pertanyaan umum. */
export function PoExtras({ po }: { po: PoContent }) {
  const hasSteps = po.steps.on && po.steps.items.length > 0;
  const hasStory = po.story.on && (po.story.title || po.story.text);
  const hasGallery = po.gallery.on && po.gallery.images.length > 0;
  const hasFaq = po.faq.on && po.faq.items.length > 0;
  if (!hasSteps && !hasStory && !hasGallery && !hasFaq) return null;
  return (
    <div className="grid gap-4">
      {hasSteps && (
        <section aria-label="Cara pre-order" className="t-card p-4">
          <h2 className="mb-3 font-display text-lg font-semibold">Cara pre-order</h2>
          <ol className="grid gap-3">
            {po.steps.items.map((s, i) => (
              <li key={i} className="flex items-start gap-3 text-sm">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-brand-ink">{i + 1}</span>
                <span className="pt-0.5 text-ink-soft">{s}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {hasStory && (
        <section aria-label="Cerita kami" className="t-card overflow-hidden">
          {po.story.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={po.story.image} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
          )}
          <div className="p-4">
            {po.story.title && <h2 className="font-display text-xl font-semibold">{po.story.title}</h2>}
            {po.story.text && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-soft">{po.story.text}</p>}
          </div>
        </section>
      )}
      {hasGallery && (
        <section aria-label="Galeri">
          <h2 className="mb-2 font-display text-lg font-semibold">Galeri</h2>
          <ul className="grid grid-cols-3 gap-2">
            {po.gallery.images.map((src) => (
              <li key={src} className="aspect-square overflow-hidden rounded-[calc(var(--r-card)*0.6)] bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {hasFaq && (
        <section aria-label="Pertanyaan umum" className="t-card p-4">
          <h2 className="mb-1 font-display text-lg font-semibold">Pertanyaan umum</h2>
          <div className="divide-y divide-line">
            {po.faq.items.map((f, i) => (
              <details key={i} className="group py-3">
                <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold">
                  {f.q}
                  <ChevronDown size={16} className="shrink-0 transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
