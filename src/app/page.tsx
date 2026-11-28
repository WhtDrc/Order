import Link from "next/link";
import { notFound } from "next/navigation";
import { getPoState } from "@/lib/po";
import { getStoreSettings } from "@/lib/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestedSlug, getTenant } from "@/lib/tenant";

export default async function Home() {
  const tenant = await getTenant();
  if (!tenant) {
    // Alamat toko yang tidak ada / dinonaktifkan -> 404. Domain utama -> halaman platform.
    if (await getRequestedSlug()) notFound();
    return (
      <main className="mx-auto grid min-h-dvh w-full max-w-lg place-items-center px-6 py-10 text-center">
        <div>
          <h1 className="font-display text-4xl font-semibold">Q-Order</h1>
          <p className="mt-2 text-muted">Pesan lewat QR meja. Buka alamat toko kamu untuk mulai.</p>
          <p className="mt-8 text-sm"><Link href="/platform" className="text-muted underline">Panel platform</Link></p>
        </div>
      </main>
    );
  }

  const admin = createAdminClient();
  const [store, po] = await Promise.all([getStoreSettings(), getPoState(admin, tenant.id)]);

  // Hanya saat uji lokal (tidak muncul di production): tombol pintas supaya bisa mencoba
  // memesan sebagai pelanggan tanpa harus mencari alamat meja dulu.
  const isDev = process.env.NODE_ENV !== "production";
  const demoTable = isDev
    ? (await admin.from("dining_tables").select("label, token").eq("tenant_id", tenant.id).eq("is_active", true).order("label").limit(1).maybeSingle()).data
    : null;

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-lg place-items-center px-6 py-10 text-center">
      <div>
        <h1 className="font-display text-4xl font-semibold">{store.name}</h1>
        {store.tagline && <p className="mt-2 text-muted">{store.tagline}</p>}
        <div className="mx-auto my-6 h-px w-24 bg-linear-to-r from-champagne to-transparent" />
        <p className="text-muted">Scan QR di meja kamu untuk mulai memesan.</p>
        {(po.kind === "open" || po.kind === "soon") && (
          <Link href="/po" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-brand px-6 font-bold text-brand-ink">Lihat pre-order</Link>
        )}

        {isDev && (
          <div className="mt-8 rounded-2xl border border-dashed border-line p-4 text-left">
            <p className="text-xs font-bold text-muted">Mode uji lokal (tidak tampil di production)</p>
            <div className="mt-3 grid gap-2">
              {demoTable ? (
                <Link href={`/t/${demoTable.token}`} className="inline-flex min-h-12 items-center justify-center rounded-full bg-brand px-6 font-bold text-brand-ink">
                  Coba pesan sebagai pelanggan (Meja {demoTable.label})
                </Link>
              ) : (
                <p className="text-sm text-muted">Belum ada meja aktif. Buat di Admin, Meja dan QR.</p>
              )}
              <Link href="/po" className="inline-flex min-h-12 items-center justify-center rounded-full border border-line font-bold">Coba halaman pre-order</Link>
            </div>
          </div>
        )}

        <p className="mt-10 text-sm"><Link href="/login" className="text-muted underline">Masuk untuk staf</Link></p>
      </div>
    </main>
  );
}
